import React from 'react';
import type { AntennaSceneSvgId } from '../data/antennaGalleryData';

interface AntennaSceneSvgProps {
  sceneId: AntennaSceneSvgId;
  className?: string;
}

/**
 * Publication-grade engineering cutaway & real-world application scenario illustrations.
 * Uses CSS variables (--c-paper, --c-panel, --c-ink, --c-ink2, --c-beam, --c-geom, --c-phase, --c-rule)
 * so every plate automatically adapts crisply to Light and Dark editorial themes.
 */
export const AntennaSceneSvg: React.FC<AntennaSceneSvgProps> = ({ sceneId, className }) => {
  const commonProps = {
    viewBox: '0 0 640 480',
    className: className ? `ant-scene-svg ${className}` : 'ant-scene-svg',
    role: 'img' as const,
    'aria-hidden': true,
  };

  switch (sceneId) {
    case 'dipole-hardware':
      return (
        <svg {...commonProps}>
          <defs>
            <linearGradient id="dh-bg" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="var(--c-sunk, #f4f1ea)" />
              <stop offset="100%" stopColor="var(--c-panel, #ebe6dc)" />
            </linearGradient>
            <linearGradient id="dh-cu" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#d98c54" />
              <stop offset="50%" stopColor="#b86631" />
              <stop offset="100%" stopColor="#8c471c" />
            </linearGradient>
            <linearGradient id="dh-al" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#c7ced6" />
              <stop offset="50%" stopColor="#8d97a4" />
              <stop offset="100%" stopColor="#5c6572" />
            </linearGradient>
          </defs>
          <rect width="640" height="480" fill="url(#dh-bg)" />
          {/* Subtle technical grid */}
          <g stroke="var(--c-rule, rgba(0,0,0,0.08))" strokeWidth="0.8">
            <line x1="320" y1="24" x2="320" y2="456" strokeDasharray="4 4" />
            <line x1="24" y1="240" x2="616" y2="240" strokeDasharray="2 6" opacity="0.5" />
          </g>

          {/* Left: Symmetric Electric Dipole Cutaway */}
          <g transform="translate(0, 0)">
            <text x="160" y="42" textAnchor="middle" fill="var(--c-ink, #1c1917)" fontSize="13" fontWeight="700">
              对称电偶极子（E 基元）
            </text>
            {/* Upper & Lower Dipole Arms */}
            <rect x="152" y="72" width="16" height="148" rx="6" fill="url(#dh-al)" stroke="var(--c-ink, #1c1917)" strokeOpacity="0.3" />
            <rect x="152" y="254" width="16" height="148" rx="6" fill="url(#dh-al)" stroke="var(--c-ink, #1c1917)" strokeOpacity="0.3" />
            {/* Insulator feed block */}
            <rect x="142" y="218" width="36" height="38" rx="4" fill="var(--c-paper, #fff)" stroke="var(--c-ink2, #57534e)" strokeWidth="1.4" />
            <circle cx="160" cy="228" r="3.5" fill="var(--c-beam, #b45309)" />
            <circle cx="160" cy="246" r="3.5" fill="var(--c-phase, #0f766e)" />
            {/* Coaxial feed + Balun */}
            <rect x="178" y="230" width="68" height="14" rx="2" fill="#475569" />
            <rect x="196" y="226" width="26" height="22" rx="3" fill="url(#dh-cu)" />
            <text x="235" y="218" fill="var(--c-ink2, #57534e)" fontSize="10.5" fontFamily="monospace">50 Ω 巴伦馈入</text>

            {/* Standing wave current distribution I(z) */}
            <path
              d="M 146 76 C 102 128, 86 184, 86 237 C 86 290, 102 346, 146 398"
              fill="none"
              stroke="var(--c-beam, #c2410c)"
              strokeWidth="2.4"
              strokeDasharray="6 3"
            />
            <path
              d="M 146 76 C 102 128, 86 184, 86 237 C 86 290, 102 346, 146 398 L 146 398 L 146 76 Z"
              fill="var(--c-beam, #c2410c)"
              fillOpacity="0.1"
            />
            <text x="72" y="241" textAnchor="end" fill="var(--c-beam, #c2410c)" fontSize="11.5" fontWeight="600">I(z)</text>
            {/* E-field polarity marks */}
            <text x="180" y="92" fill="var(--c-beam, #c2410c)" fontSize="13" fontWeight="700">+</text>
            <text x="180" y="392" fill="var(--c-phase, #0f766e)" fontSize="14" fontWeight="700">−</text>
            <text x="160" y="438" textAnchor="middle" fill="var(--c-ink2, #57534e)" fontSize="11">
              驻波电流居中最大 · 端头开路为零
            </text>
          </g>

          {/* Right: Shielded Small Magnetic Loop */}
          <g transform="translate(320, 0)">
            <text x="160" y="42" textAnchor="middle" fill="var(--c-ink, #1c1917)" fontSize="13" fontWeight="700">
              开缝静电屏蔽小磁环（H 基元）
            </text>
            {/* Outer copper shield loop with top capacitive gap */}
            <path
              d="M 152 104 A 118 118 0 1 0 168 104"
              fill="none"
              stroke="url(#dh-cu)"
              strokeWidth="15"
              strokeLinecap="butt"
            />
            {/* Inner concentric conductor */}
            <path
              d="M 156 104 A 118 118 0 1 0 164 104"
              fill="none"
              stroke="#fde68a"
              strokeWidth="2.5"
              strokeDasharray="6 4"
            />
            {/* Top shield break / tuning gap */}
            <rect x="148" y="93" width="24" height="22" rx="3" fill="var(--c-paper, #fff)" stroke="var(--c-beam, #b45309)" strokeWidth="1.4" />
            <line x1="156" y1="98" x2="156" y2="110" stroke="var(--c-beam, #b45309)" strokeWidth="2" />
            <line x1="164" y1="98" x2="164" y2="110" stroke="var(--c-beam, #b45309)" strokeWidth="2" />
            <text x="160" y="82" textAnchor="middle" fill="var(--c-beam, #b45309)" fontSize="10.5" fontFamily="monospace">
              顶部屏蔽开缝 + 调谐电容
            </text>

            {/* Magnetic flux arrows piercing loop */}
            <g stroke="var(--c-phase, #0f766e)" strokeWidth="1.8" fill="none">
              <circle cx="160" cy="222" r="34" strokeDasharray="4 4" opacity="0.65" />
              <circle cx="160" cy="222" r="14" fill="var(--c-phase, #0f766e)" fillOpacity="0.16" />
              <circle cx="160" cy="222" r="3.5" fill="var(--c-phase, #0f766e)" />
            </g>
            <text x="160" y="274" textAnchor="middle" fill="var(--c-phase, #0f766e)" fontSize="11.5" fontWeight="600">
              交变磁通 Φ = ∮ B·dS
            </text>

            {/* Base amplifier / matching box */}
            <rect x="122" y="334" width="76" height="44" rx="5" fill="url(#dh-al)" stroke="var(--c-ink, #1c1917)" strokeOpacity="0.35" />
            <circle cx="160" cy="356" r="8" fill="#d97706" />
            <circle cx="160" cy="356" r="3" fill="#fffbeb" />
            <text x="160" y="396" textAnchor="middle" fill="var(--c-ink2, #57534e)" fontSize="10.5" fontFamily="monospace">
              平衡前置低噪放 / 匹配盒
            </text>
            <text x="160" y="438" textAnchor="middle" fill="var(--c-ink2, #57534e)" fontSize="11">
              均匀环流等价磁偶极矩 · 屏蔽近区电场噪声
            </text>
          </g>
        </svg>
      );

    case 'dipole-scene':
      return (
        <svg {...commonProps}>
          <defs>
            <linearGradient id="ds-sky" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#1e3a5f" stopOpacity="0.14" />
              <stop offset="100%" stopColor="var(--c-sunk, #f4f1ea)" />
            </linearGradient>
          </defs>
          <rect width="640" height="480" fill="url(#ds-sky)" />
          {/* Split two real-world scenarios */}
          <line x1="330" y1="28" x2="330" y2="452" stroke="var(--c-rule, rgba(0,0,0,0.12))" strokeDasharray="4 4" />

          {/* Left Scene: HF Radio Direction Finding (RDF) Null Positioning */}
          <text x="165" y="42" textAnchor="middle" fill="var(--c-ink, #1c1917)" fontSize="13" fontWeight="700">
            场景一：无线电测向（零深精准寻向）
          </text>
          {/* Horizon */}
          <path d="M 20 356 Q 100 326 175 344 T 315 350 L 315 410 L 20 410 Z" fill="var(--c-panel, #e7e2d7)" />
          {/* Distant Transmitter Tower */}
          <g transform="translate(68, 250)">
            <path d="M 0 92 L 14 0 L 28 92 M 5 64 L 23 64 M 9 34 L 19 34" fill="none" stroke="var(--c-ink2, #57534e)" strokeWidth="1.8" />
            <circle cx="14" cy="-2" r="4" fill="var(--c-beam, #c2410c)" />
            <path d="M 28 4 A 24 24 0 0 1 28 32" fill="none" stroke="var(--c-beam, #c2410c)" strokeWidth="1.6" />
            <path d="M 38 -4 A 38 38 0 0 1 38 40" fill="none" stroke="var(--c-beam, #c2410c)" strokeWidth="1.4" opacity="0.7" />
            <text x="14" y="112" textAnchor="middle" fill="var(--c-ink2, #57534e)" fontSize="10.5">未知发射源</text>
          </g>
          {/* RDF Station with Figure-8 Null Pattern */}
          <g transform="translate(226, 240)">
            {/* Figure-8 horizontal pattern */}
            <ellipse cx="0" cy="-42" rx="22" ry="42" fill="var(--c-phase, #0f766e)" fillOpacity="0.16" stroke="var(--c-phase, #0f766e)" strokeWidth="1.8" />
            <ellipse cx="0" cy="42" rx="22" ry="42" fill="var(--c-phase, #0f766e)" fillOpacity="0.16" stroke="var(--c-phase, #0f766e)" strokeWidth="1.8" />
            {/* Null axis pointing to transmitter */}
            <line x1="-112" y1="0" x2="62" y2="0" stroke="var(--c-beam, #c2410c)" strokeWidth="1.8" strokeDasharray="5 3" />
            {/* Loop Icon */}
            <circle cx="0" cy="0" r="14" fill="var(--c-paper, #fff)" stroke="#b86631" strokeWidth="3.5" />
            <text x="-58" y="-8" textAnchor="middle" fill="var(--c-beam, #c2410c)" fontSize="10.5" fontWeight="700">锐利零深 (Null)</text>
            <text x="0" y="106" textAnchor="middle" fill="var(--c-ink2, #57534e)" fontSize="10.5">旋转磁环测向站</text>
          </g>
          <text x="165" y="438" textAnchor="middle" fill="var(--c-ink2, #57534e)" fontSize="11">
            利用环轴向 0 响应比主瓣峰值精度高 10 倍以上
          </text>

          {/* Right Scene: 13.56 MHz Smartphone NFC Near-Field Magnetic Coupling */}
          <text x="485" y="42" textAnchor="middle" fill="var(--c-ink, #1c1917)" fontSize="13" fontWeight="700">
            场景二：13.56 MHz NFC 近场磁耦合
          </text>
          {/* Reader Terminal */}
          <g transform="translate(415, 290)">
            <rect x="0" y="0" width="140" height="72" rx="10" fill="var(--c-panel, #e7e2d7)" stroke="var(--c-ink2, #57534e)" strokeWidth="1.6" />
            <rect x="24" y="14" width="92" height="44" rx="6" fill="none" stroke="#b86631" strokeWidth="2.4" />
            <rect x="31" y="20" width="78" height="32" rx="4" fill="none" stroke="#b86631" strokeWidth="1.8" />
            <text x="70" y="40" textAnchor="middle" fill="var(--c-ink, #1c1917)" fontSize="11" fontFamily="monospace">读卡器平面环</text>
          </g>
          {/* Smartphone with PCB loop coil */}
          <g transform="translate(432, 114)">
            <rect x="0" y="0" width="106" height="82" rx="12" fill="var(--c-paper, #fff)" stroke="var(--c-ink, #1c1917)" strokeWidth="1.8" />
            <rect x="16" y="14" width="74" height="54" rx="5" fill="none" stroke="var(--c-phase, #0f766e)" strokeWidth="2.2" />
            <rect x="23" y="21" width="60" height="40" rx="3" fill="none" stroke="var(--c-phase, #0f766e)" strokeWidth="1.6" />
            <text x="53" y="45" textAnchor="middle" fill="var(--c-phase, #0f766e)" fontSize="10.5" fontWeight="700">手机 NFC 线圈</text>
          </g>
          {/* Coupled Magnetic Flux Lines */}
          <g fill="none" stroke="var(--c-beam, #c2410c)" strokeWidth="1.8">
            <path d="M 485 186 C 485 220, 485 266, 485 306" />
            <path d="M 455 190 C 430 232, 430 264, 455 304" strokeDasharray="4 3" />
            <path d="M 515 190 C 540 232, 540 264, 515 304" strokeDasharray="4 3" />
          </g>
          <text x="556" y="248" fill="var(--c-beam, #c2410c)" fontSize="11" fontWeight="600">准静态磁场 H</text>
          <text x="556" y="264" fill="var(--c-ink2, #57534e)" fontSize="10">r ≪ λ / 2π</text>
          <text x="485" y="438" textAnchor="middle" fill="var(--c-ink2, #57534e)" fontSize="11">
            互感耦合能量局限于数厘米 · 天然防窃听
          </text>
        </svg>
      );

    case 'yagi-scene':
      return (
        <svg {...commonProps}>
          <defs>
            <linearGradient id="ys-sky" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#0f4c81" stopOpacity="0.16" />
              <stop offset="100%" stopColor="var(--c-sunk, #f4f1ea)" />
            </linearGradient>
            <linearGradient id="ys-beam" x1="0" y1="0" x2="1" y2="0">
              <stop offset="0%" stopColor="var(--c-beam, #c2410c)" stopOpacity="0.45" />
              <stop offset="100%" stopColor="var(--c-beam, #c2410c)" stopOpacity="0.03" />
            </linearGradient>
          </defs>
          <rect width="640" height="480" fill="url(#ys-sky)" />
          {/* Mountain terrain */}
          <path d="M 0 380 L 95 290 L 185 352 L 320 390 L 470 320 L 580 268 L 640 315 L 640 480 L 0 480 Z" fill="var(--c-panel, #e6e0d4)" />
          <path d="M 0 415 L 150 365 L 340 412 L 520 362 L 640 398 L 640 480 L 0 480 Z" fill="var(--c-sunk, #dcd5c7)" opacity="0.7" />

          <text x="320" y="38" textAnchor="middle" fill="var(--c-ink, #1c1917)" fontSize="13.5" fontWeight="700">
            典型应用：跨山 VHF/UHF 点对点中继链路与屋顶电视定向接收
          </text>

          {/* Left Hilltop Relay Mast with Yagi */}
          <g transform="translate(88, 178)">
            <line x1="12" y1="0" x2="12" y2="122" stroke="var(--c-ink2, #57534e)" strokeWidth="3.5" />
            <line x1="0" y1="122" x2="24" y2="122" stroke="var(--c-ink2, #57534e)" strokeWidth="2.5" />
            {/* Yagi boom pointing right */}
            <g transform="translate(12, 20)">
              <line x1="-18" y1="0" x2="54" y2="0" stroke="var(--c-ink, #1c1917)" strokeWidth="2.8" />
              <line x1="-12" y1="-22" x2="-12" y2="22" stroke="var(--c-ink, #1c1917)" strokeWidth="2.5" />
              <line x1="2" y1="-19" x2="2" y2="19" stroke="#b86631" strokeWidth="3.2" />
              <line x1="18" y1="-16" x2="18" y2="16" stroke="var(--c-ink, #1c1917)" strokeWidth="2.2" />
              <line x1="34" y1="-15" x2="34" y2="15" stroke="var(--c-ink, #1c1917)" strokeWidth="2.2" />
              <line x1="50" y1="-14" x2="50" y2="14" stroke="var(--c-ink, #1c1917)" strokeWidth="2.2" />
            </g>
            <text x="12" y="142" textAnchor="middle" fill="var(--c-ink, #1c1917)" fontSize="11" fontWeight="600">山顶中继站</text>
          </g>

          {/* End-fire Directional Beam Cone & Back Lobe Suppression */}
          <path d="M 156 198 C 260 156, 390 154, 520 176 L 520 220 C 390 242, 260 240, 156 198 Z" fill="url(#ys-beam)" />
          <path d="M 156 198 C 270 170, 390 170, 514 198" fill="none" stroke="var(--c-beam, #c2410c)" strokeWidth="2" strokeDasharray="7 4" />
          {/* Small suppressed back lobe */}
          <ellipse cx="76" cy="198" rx="14" ry="8" fill="var(--c-phase, #0f766e)" fillOpacity="0.2" stroke="var(--c-phase, #0f766e)" strokeWidth="1.2" />
          <text x="330" y="152" textAnchor="middle" fill="var(--c-beam, #c2410c)" fontSize="11.5" fontWeight="700">
            端射高增益主瓣（10 – 16 dBi · 强前后比抑多径）
          </text>
          <text x="56" y="176" textAnchor="middle" fill="var(--c-phase, #0f766e)" fontSize="10">背瓣抑制</text>

          {/* Right Rooftop / Remote Station Receiving Yagi */}
          <g transform="translate(526, 178)">
            <rect x="6" y="88" width="54" height="44" rx="2" fill="var(--c-paper, #fff)" stroke="var(--c-ink2, #57534e)" strokeWidth="1.5" />
            <polygon points="0,90 33,68 66,90" fill="var(--c-ink2, #57534e)" opacity="0.7" />
            <line x1="33" y1="10" x2="33" y2="70" stroke="var(--c-ink2, #57534e)" strokeWidth="3" />
            <g transform="translate(33, 20) scale(-1, 1)">
              <line x1="-16" y1="0" x2="46" y2="0" stroke="var(--c-ink, #1c1917)" strokeWidth="2.6" />
              <line x1="-10" y1="-20" x2="-10" y2="20" stroke="var(--c-ink, #1c1917)" strokeWidth="2.4" />
              <line x1="4" y1="-17" x2="4" y2="17" stroke="#b86631" strokeWidth="3" />
              <line x1="20" y1="-14" x2="20" y2="14" stroke="var(--c-ink, #1c1917)" strokeWidth="2" />
              <line x1="36" y1="-13" x2="36" y2="13" stroke="var(--c-ink, #1c1917)" strokeWidth="2" />
            </g>
            <text x="33" y="152" textAnchor="middle" fill="var(--c-ink, #1c1917)" fontSize="11" fontWeight="600">远端接收站</text>
          </g>

          {/* Bottom legend strip */}
          <text x="320" y="446" textAnchor="middle" fill="var(--c-ink2, #57534e)" fontSize="11">
            单端馈电 + 寄生引向器相干叠加 → 无需供电或复杂功分器即可实现数十公里视距链路
          </text>
        </svg>
      );

    case 'helical-hardware':
      return (
        <svg {...commonProps}>
          <rect width="640" height="480" fill="var(--c-sunk, #f4f1ea)" />
          <text x="320" y="40" textAnchor="middle" fill="var(--c-ink, #1c1917)" fontSize="13.5" fontWeight="700">
            轴向模右旋圆极化（RHCP）铜管螺旋天线结构剖面
          </text>

          {/* Ground Reflector Disc (Perspective Ellipse) */}
          <g transform="translate(128, 250)">
            <ellipse cx="0" cy="0" rx="26" ry="104" fill="#94a3b8" stroke="var(--c-ink, #1c1917)" strokeWidth="1.8" />
            <ellipse cx="6" cy="0" rx="22" ry="96" fill="#cbd5e1" stroke="#64748b" strokeWidth="1" />
            {/* Coax feed at rear */}
            <rect x="-46" y="-8" width="22" height="16" rx="2" fill="#d97706" />
            <text x="-38" y="28" textAnchor="middle" fill="var(--c-ink2, #57534e)" fontSize="10" fontFamily="monospace">SMA / N</text>
            <text x="0" y="128" textAnchor="middle" fill="var(--c-ink2, #57534e)" fontSize="10.5">金属反射底板 (D ≈ 0.8λ)</text>
          </g>

          {/* Central Dielectric Boom */}
          <rect x="134" y="242" width="380" height="16" rx="4" fill="var(--c-paper, #fff)" stroke="var(--c-rule2, #a8a29e)" strokeWidth="1.2" />

          {/* Helical Copper Winding (6 turns) */}
          {[0, 1, 2, 3, 4, 5].map((i) => {
            const x = 158 + i * 56;
            return (
              <g key={i}>
                {/* Back half of turn */}
                <path
                  d={`M ${x} 174 C ${x + 18} 174, ${x + 28} 214, ${x + 28} 250 C ${x + 28} 286, ${x + 38} 326, ${x + 56} 326`}
                  fill="none"
                  stroke="#9a4f23"
                  strokeWidth="6.5"
                  strokeLinecap="round"
                  opacity="0.55"
                />
                {/* Front half of turn */}
                <path
                  d={`M ${x - 28} 326 C ${x - 10} 326, ${x} 286, ${x} 250 C ${x} 214, ${x + 10} 174, ${x + 28} 174`}
                  fill="none"
                  stroke="#d97736"
                  strokeWidth="7.5"
                  strokeLinecap="round"
                />
              </g>
            );
          })}

          {/* Dimension callouts: S (pitch) and C (circumference) */}
          <g stroke="var(--c-phase, #0f766e)" strokeWidth="1.5">
            <line x1="214" y1="142" x2="270" y2="142" />
            <line x1="214" y1="136" x2="214" y2="152" />
            <line x1="270" y1="136" x2="270" y2="152" />
          </g>
          <text x="242" y="132" textAnchor="middle" fill="var(--c-phase, #0f766e)" fontSize="11" fontFamily="monospace" fontWeight="700">
            螺距 S ≈ 0.25λ
          </text>

          <g stroke="var(--c-beam, #c2410c)" strokeWidth="1.5">
            <line x1="536" y1="174" x2="536" y2="326" />
            <line x1="528" y1="174" x2="544" y2="174" />
            <line x1="528" y1="326" x2="544" y2="326" />
          </g>
          <text x="550" y="246" fill="var(--c-beam, #c2410c)" fontSize="11" fontFamily="monospace" fontWeight="700">D ≈ λ/π</text>
          <text x="550" y="264" fill="var(--c-ink2, #57534e)" fontSize="10.5">周长 C ≈ 1.0λ</text>

          {/* Circular Polarization Rotation Arrow */}
          <path d="M 556 122 A 24 24 0 1 1 536 146" fill="none" stroke="var(--c-beam, #c2410c)" strokeWidth="2.2" />
          <polygon points="530,148 544,151 538,137" fill="var(--c-beam, #c2410c)" />
          <text x="556" y="102" textAnchor="middle" fill="var(--c-beam, #c2410c)" fontSize="11" fontWeight="700">RHCP 端射</text>

          <text x="320" y="440" textAnchor="middle" fill="var(--c-ink2, #57534e)" fontSize="11">
            沿螺旋绕线行波传播 · 满足汉森-伍德亚德相速自平衡条件（带宽 ≈ 1.7:1）
          </text>
        </svg>
      );

    case 'helical-scene':
      return (
        <svg {...commonProps}>
          <defs>
            <linearGradient id="hs-space" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#0b1f3a" stopOpacity="0.22" />
              <stop offset="65%" stopColor="var(--c-sunk, #f4f1ea)" />
              <stop offset="100%" stopColor="var(--c-panel, #e7e2d7)" />
            </linearGradient>
          </defs>
          <rect width="640" height="480" fill="url(#hs-space)" />
          <text x="320" y="38" textAnchor="middle" fill="var(--c-ink, #1c1917)" fontSize="13.5" fontWeight="700">
            典型应用：低轨卫星圆极化测控（螺旋）与地面车载全向通信（单极子）
          </text>

          {/* LEO Satellite upper right */}
          <g transform="translate(462, 102) rotate(-18)">
            <rect x="-18" y="-14" width="36" height="28" rx="3" fill="#475569" stroke="var(--c-ink, #1c1917)" strokeWidth="1.4" />
            <rect x="-78" y="-10" width="56" height="20" fill="#2563eb" fillOpacity="0.72" stroke="#1e3a8a" strokeWidth="1.2" />
            <rect x="22" y="-10" width="56" height="20" fill="#2563eb" fillOpacity="0.72" stroke="#1e3a8a" strokeWidth="1.2" />
            <text x="0" y="-22" textAnchor="middle" fill="var(--c-ink, #1c1917)" fontSize="10.5" fontWeight="600">LEO 遥感/测控卫星</text>
          </g>

          {/* Ionosphere Faraday Rotation Band */}
          <path d="M 32 195 Q 320 165 608 195" fill="none" stroke="var(--c-phase, #0f766e)" strokeWidth="1.5" strokeDasharray="6 4" opacity="0.6" />
          <text x="320" y="176" textAnchor="middle" fill="var(--c-phase, #0f766e)" fontSize="10.5">电离层（圆极化免疫法拉第极化旋转）</text>

          {/* Circularly Polarized Corkscrew Wave */}
          <path
            d="M 155 316 C 185 280, 215 292, 232 262 C 250 232, 276 248, 298 220 C 320 192, 348 206, 370 180 C 392 154, 418 164, 444 134"
            fill="none"
            stroke="var(--c-beam, #c2410c)"
            strokeWidth="2.4"
          />

          {/* Ground Helical Tracking Array (Left) */}
          <g transform="translate(115, 340)">
            <rect x="-24" y="16" width="48" height="36" rx="4" fill="var(--c-paper, #fff)" stroke="var(--c-ink2, #57534e)" strokeWidth="1.5" />
            <line x1="0" y1="16" x2="0" y2="-10" stroke="var(--c-ink2, #57534e)" strokeWidth="4" />
            <g transform="translate(0, -14) rotate(-36)">
              <line x1="0" y1="-16" x2="0" y2="16" stroke="var(--c-ink, #1c1917)" strokeWidth="3" />
              <path d="M 4 -10 L 14 10 L 24 -10 L 34 10 L 44 -10 L 54 10" fill="none" stroke="#c2632b" strokeWidth="2.8" />
            </g>
            <text x="0" y="72" textAnchor="middle" fill="var(--c-ink, #1c1917)" fontSize="11" fontWeight="600">地面螺旋追踪阵</text>
          </g>

          {/* Vehicle Monopole Omnidirectional Coverage (Right) */}
          <g transform="translate(450, 342)">
            {/* Toroidal horizontal pattern */}
            <ellipse cx="0" cy="-22" rx="110" ry="26" fill="var(--c-phase, #0f766e)" fillOpacity="0.14" stroke="var(--c-phase, #0f766e)" strokeWidth="1.6" strokeDasharray="5 3" />
            {/* Car silhouette */}
            <path d="M -48 28 L -42 8 L -20 -6 L 22 -6 L 42 8 L 52 28 Z" fill="var(--c-paper, #fff)" stroke="var(--c-ink, #1c1917)" strokeWidth="1.8" />
            <circle cx="-26" cy="28" r="10" fill="#475569" />
            <circle cx="28" cy="28" r="10" fill="#475569" />
            {/* λ/4 whip monopole on metal roof */}
            <line x1="0" y1="-6" x2="0" y2="-56" stroke="var(--c-beam, #c2410c)" strokeWidth="3" />
            <circle cx="0" cy="-58" r="3" fill="var(--c-beam, #c2410c)" />
            <text x="0" y="64" textAnchor="middle" fill="var(--c-ink, #1c1917)" fontSize="11" fontWeight="600">车载 λ/4 单极子（车身即镜像地）</text>
          </g>

          <text x="320" y="446" textAnchor="middle" fill="var(--c-ink2, #57534e)" fontSize="11">
            星地通信看重圆极化抗滚转，地面移动通信依托单极子 360° 水平全向覆盖
          </text>
        </svg>
      );

    case 'aesa-scene':
      return (
        <svg {...commonProps}>
          <defs>
            <linearGradient id="as-bg" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#0f2942" stopOpacity="0.18" />
              <stop offset="100%" stopColor="var(--c-sunk, #f4f1ea)" />
            </linearGradient>
          </defs>
          <rect width="640" height="480" fill="url(#as-bg)" />
          <text x="320" y="36" textAnchor="middle" fill="var(--c-ink, #1c1917)" fontSize="13.5" fontWeight="700">
            典型应用：无机械转动微秒级电子扫描 · 多目标并发跟踪与低轨星链通信
          </text>

          {/* Ground / Naval Platform with Flat Tilted AESA Panel */}
          <g transform="translate(320, 368)">
            <rect x="-110" y="18" width="220" height="24" rx="4" fill="var(--c-panel, #e2ddd2)" stroke="var(--c-ink2, #57534e)" strokeWidth="1.4" />
            <polygon points="-58,18 -46,-8 46,-8 58,18" fill="#334155" stroke="var(--c-ink, #1c1917)" strokeWidth="1.6" />
            {/* Gold T/R element dots */}
            {[-32, -16, 0, 16, 32].map((dx) => (
              <circle key={dx} cx={dx} cy="4" r="3" fill="#f59e0b" />
            ))}
            <text x="0" y="60" textAnchor="middle" fill="var(--c-ink, #1c1917)" fontSize="11" fontWeight="700">
              静止平板有源相控阵（Δφ 实时电控移相）
            </text>
          </g>

          {/* Beam 1: Left Tracking Aircraft */}
          <path d="M 304 358 L 96 146 L 146 116 Z" fill="var(--c-beam, #c2410c)" fillOpacity="0.18" stroke="var(--c-beam, #c2410c)" strokeWidth="1.4" />
          <g transform="translate(116, 128) rotate(22)">
            <path d="M -22 0 L 24 0 M 0 -18 L -8 0 L 0 18 M -18 -7 L -22 0 L -18 7" fill="none" stroke="var(--c-ink, #1c1917)" strokeWidth="2.4" />
          </g>
          <text x="116" y="96" textAnchor="middle" fill="var(--c-beam, #c2410c)" fontSize="11" fontWeight="700">波束 1：高速目标跟踪</text>

          {/* Beam 2: Center High-Speed LEO Satellite Downlink */}
          <path d="M 320 358 L 292 106 L 348 106 Z" fill="var(--c-phase, #0f766e)" fillOpacity="0.18" stroke="var(--c-phase, #0f766e)" strokeWidth="1.4" />
          <g transform="translate(320, 96)">
            <rect x="-12" y="-8" width="24" height="16" rx="2" fill="#475569" />
            <rect x="-46" y="-5" width="30" height="10" fill="#2563eb" fillOpacity="0.75" />
            <rect x="16" y="-5" width="30" height="10" fill="#2563eb" fillOpacity="0.75" />
          </g>
          <text x="320" y="72" textAnchor="middle" fill="var(--c-phase, #0f766e)" fontSize="11" fontWeight="700">波束 2：星链宽带回传</text>

          {/* Beam 3: Right Adaptive Null toward Jammer */}
          <path d="M 336 358 L 480 120 L 534 152 Z" fill="#6366f1" fillOpacity="0.16" stroke="#6366f1" strokeWidth="1.4" />
          <text x="512" y="106" textAnchor="middle" fill="#6366f1" fontSize="11" fontWeight="700">波束 3：广域搜索</text>

          {/* Jammer with Adaptive Null */}
          <g transform="translate(556, 256)">
            <circle cx="0" cy="0" r="14" fill="var(--c-paper, #fff)" stroke="#dc2626" strokeWidth="1.8" strokeDasharray="3 2" />
            <line x1="-8" y1="-8" x2="8" y2="8" stroke="#dc2626" strokeWidth="2" />
            <line x1="8" y1="-8" x2="-8" y2="8" stroke="#dc2626" strokeWidth="2" />
            <line x1="-18" y1="6" x2="-198" y2="96" stroke="#dc2626" strokeWidth="1.3" strokeDasharray="4 4" />
            <text x="0" y="32" textAnchor="middle" fill="#dc2626" fontSize="10.5" fontWeight="700">干扰源 → 置零陷</text>
          </g>

          {/* Scan sector arc ±60° */}
          <path d="M 164 290 A 174 174 0 0 1 476 290" fill="none" stroke="var(--c-ink2, #57534e)" strokeWidth="1.2" strokeDasharray="3 5" />
          <text x="208" y="330" fill="var(--c-ink2, #57534e)" fontSize="10.5" fontFamily="monospace">±60° 无栅瓣扫描视场</text>
        </svg>
      );

    case 'horn-scene':
      return (
        <svg {...commonProps}>
          <rect width="640" height="480" fill="var(--c-sunk, #f4f1ea)" />
          <line x1="330" y1="26" x2="330" y2="452" stroke="var(--c-rule, rgba(0,0,0,0.12))" strokeDasharray="4 4" />

          {/* Left: Anechoic Chamber Absolute Gain Comparison */}
          <text x="165" y="40" textAnchor="middle" fill="var(--c-ink, #1c1917)" fontSize="13" fontWeight="700">
            场景一：微波暗室标准增益比对基准
          </text>
          <rect x="24" y="64" width="286" height="334" rx="8" fill="#1e293b" fillOpacity="0.08" stroke="var(--c-rule2, #a8a29e)" strokeWidth="1.2" />
          {/* Absorber sawtooth top & bottom */}
          <path d="M 32 72 l 12 16 l 12 -16 l 12 16 l 12 -16 l 12 16 l 12 -16 l 12 16 l 12 -16 l 12 16 l 12 -16 l 12 16 l 12 -16 l 12 16 l 12 -16 l 12 16 l 12 -16 l 12 16 l 12 -16 l 12 16 l 12 -16 l 12 16 l 12 -16" fill="none" stroke="#334155" strokeWidth="1.4" opacity="0.65" />
          {/* Standard Gain Horn (TX) */}
          <g transform="translate(56, 232)">
            <rect x="0" y="-12" width="18" height="24" fill="#b45309" />
            <polygon points="18,-12 64,-34 64,34 18,12" fill="#d97706" stroke="#78350f" strokeWidth="1.4" />
            <text x="36" y="54" textAnchor="middle" fill="var(--c-ink, #1c1917)" fontSize="10.5" fontWeight="700">标准增益喇叭</text>
            <text x="36" y="68" textAnchor="middle" fill="var(--c-ink2, #57534e)" fontSize="9.5" fontFamily="monospace">G_std ±0.2 dB</text>
          </g>
          {/* Plane wave front */}
          <g stroke="var(--c-beam, #c2410c)" strokeWidth="1.8" fill="none">
            <path d="M 142 192 Q 152 232 142 272" />
            <path d="M 164 188 Q 174 232 164 276" />
            <path d="M 186 186 Q 194 232 186 278" />
            <line x1="126" y1="232" x2="220" y2="232" strokeDasharray="5 3" />
          </g>
          {/* AUT on rotary pedestal */}
          <g transform="translate(248, 232)">
            <rect x="-14" y="-26" width="28" height="52" rx="4" fill="var(--c-paper, #fff)" stroke="var(--c-phase, #0f766e)" strokeWidth="2" />
            <line x1="0" y1="26" x2="0" y2="96" stroke="var(--c-ink2, #57534e)" strokeWidth="4" />
            <rect x="-24" y="96" width="48" height="12" rx="2" fill="#64748b" />
            <text x="0" y="-36" textAnchor="middle" fill="var(--c-phase, #0f766e)" fontSize="10.5" fontWeight="700">待测天线 (AUT)</text>
          </g>
          <text x="165" y="438" textAnchor="middle" fill="var(--c-ink2, #57534e)" fontSize="11">
            替代法 / 三天线法绝对增益标定的法定“砝码”
          </text>

          {/* Right: Primary Feed Illuminating Reflector Dish */}
          <text x="485" y="40" textAnchor="middle" fill="var(--c-ink, #1c1917)" fontSize="13" fontWeight="700">
            场景二：大口径反射面初级馈源
          </text>
          {/* Parabolic dish curve */}
          <path d="M 556 108 Q 478 232 556 356" fill="none" stroke="var(--c-ink, #1c1917)" strokeWidth="4.5" strokeLinecap="round" />
          {/* Horn Feed at focus */}
          <g transform="translate(414, 232)">
            <polygon points="0,-16 28,-8 28,8 0,16" fill="#d97706" stroke="#78350f" strokeWidth="1.4" />
            <text x="10" y="36" textAnchor="middle" fill="var(--c-ink, #1c1917)" fontSize="10.5" fontWeight="700">波纹/角锥馈源</text>
          </g>
          {/* Illumination taper rays */}
          <g stroke="var(--c-beam, #c2410c)" strokeWidth="1.6" strokeDasharray="5 3">
            <line x1="442" y1="232" x2="544" y2="128" />
            <line x1="442" y1="232" x2="517" y2="232" />
            <line x1="442" y1="232" x2="544" y2="336" />
          </g>
          {/* Reflected collimated beam */}
          <g stroke="var(--c-phase, #0f766e)" strokeWidth="2">
            <line x1="544" y1="128" x2="364" y2="128" />
            <line x1="544" y1="336" x2="364" y2="336" />
          </g>
          <text x="454" y="114" textAnchor="middle" fill="var(--c-phase, #0f766e)" fontSize="10.5" fontWeight="700">边缘 −10 dB 照射锥削</text>
          <text x="485" y="438" textAnchor="middle" fill="var(--c-ink2, #57534e)" fontSize="11">
            精准控制张角与相位中心 · 平衡口径效率与溢出损耗
          </text>
        </svg>
      );

    case 'dish-optics':
      return (
        <svg {...commonProps}>
          <rect width="640" height="480" fill="var(--c-sunk, #f4f1ea)" />
          <text x="320" y="36" textAnchor="middle" fill="var(--c-ink, #1c1917)" fontSize="13.5" fontWeight="700">
            卡塞格伦双反射面几何光学等光程剖视（主抛物面 + 副双曲面）
          </text>

          {/* Optical Axis */}
          <line x1="56" y1="246" x2="594" y2="246" stroke="var(--c-rule2, #a8a29e)" strokeWidth="1.2" strokeDasharray="6 4" />

          {/* Main Parabolic Dish */}
          <path d="M 244 82 Q 112 246 244 410" fill="none" stroke="var(--c-ink, #1c1917)" strokeWidth="5.5" strokeLinecap="round" />
          <text x="150" y="102" fill="var(--c-ink, #1c1917)" fontSize="11.5" fontWeight="700">主抛物面</text>

          {/* Vertex Corrugated Feed Horn */}
          <g transform="translate(154, 246)">
            <rect x="-26" y="-14" width="26" height="28" fill="#475569" />
            <polygon points="0,-14 38,-22 38,22 0,14" fill="#d97706" stroke="#78350f" strokeWidth="1.4" />
            <text x="-34" y="42" textAnchor="middle" fill="var(--c-ink, #1c1917)" fontSize="10.5" fontWeight="700">波纹馈源</text>
            <text x="-34" y="56" textAnchor="middle" fill="var(--c-ink2, #57534e)" fontSize="9.5">+ 制冷 LNA</text>
          </g>

          {/* Hyperbolic Sub-Reflector near Focus */}
          <path d="M 378 192 Q 354 246 378 300" fill="none" stroke="var(--c-beam, #c2410c)" strokeWidth="4.5" strokeLinecap="round" />
          <text x="414" y="188" fill="var(--c-beam, #c2410c)" fontSize="11" fontWeight="700">双曲面副反射器</text>

          {/* Virtual Focus F1 & Real Focus F2 */}
          <circle cx="192" cy="246" r="4" fill="var(--c-beam, #c2410c)" />
          <text x="242" y="218" textAnchor="middle" fill="var(--c-beam, #c2410c)" fontSize="10" fontFamily="monospace" fontWeight="600">F₂ (馈源相心)</text>
          <circle cx="404" cy="246" r="4" fill="var(--c-phase, #0f766e)" />
          <text x="414" y="262" fill="var(--c-phase, #0f766e)" fontSize="10" fontFamily="monospace">F₁ (抛物面实焦点)</text>

          {/* Ray Path 1 (Upper) & Ray Path 2 (Lower) */}
          <g fill="none" stroke="var(--c-beam, #c2410c)" strokeWidth="2">
            <polyline points="192,246 369,206 218,116 566,116" />
            <polyline points="192,246 369,286 218,376 566,376" />
          </g>
          {/* Secondary inner ray */}
          <g fill="none" stroke="var(--c-phase, #0f766e)" strokeWidth="1.7" strokeDasharray="5 3">
            <polyline points="192,246 364,228 190,174 566,174" />
            <polyline points="192,246 364,264 190,318 566,318" />
          </g>

          {/* Equal Phase Aperture Plane */}
          <line x1="518" y1="88" x2="518" y2="404" stroke="var(--c-phase, #0f766e)" strokeWidth="2.4" strokeDasharray="8 4" />
          <text x="530" y="102" fill="var(--c-phase, #0f766e)" fontSize="11" fontWeight="700">等相口径面</text>
          <text x="530" y="148" fill="var(--c-ink2, #57534e)" fontSize="10.5">出射平面波 →</text>
          <text x="530" y="366" fill="var(--c-ink2, #57534e)" fontSize="10.5">冷天空溢出 (~3 K)</text>

          <text x="320" y="446" textAnchor="middle" fill="var(--c-ink2, #57534e)" fontSize="11">
            折叠等效焦距更长（降低交叉极化）· 后端重型 LNA 紧邻主面背舱缩短馈线损耗
          </text>
        </svg>
      );

    case 'patch-scene':
      return (
        <svg {...commonProps}>
          <rect width="640" height="480" fill="var(--c-sunk, #f4f1ea)" />
          <line x1="320" y1="28" x2="320" y2="452" stroke="var(--c-rule, rgba(0,0,0,0.12))" strokeDasharray="4 4" />

          {/* Left: 77 GHz 3T4R Asymmetric MIMO Virtual Aperture Synthesis */}
          <text x="160" y="40" textAnchor="middle" fill="var(--c-ink, #1c1917)" fontSize="13" fontWeight="700">
            机理：3T4R 非对称收发阵合成 12 通道虚拟 MIMO
          </text>
          {/* Physical PCB Box */}
          <rect x="30" y="64" width="260" height="172" rx="6" fill="var(--c-paper, #fff)" stroke="var(--c-rule, rgba(0,0,0,0.16))" />
          <text x="160" y="84" textAnchor="middle" fill="var(--c-ink2, #57534e)" fontSize="9.5" fontFamily="monospace">
            物理 PCB：左 3 TX（宽发 2d）+ 右 4 RX（窄收 0.5λ）
          </text>
          {/* 3 Sparse TX series columns */}
          {[56, 98, 140].map((cx, i) => (
            <g key={`tx-${cx}`}>
              {[104, 122, 140, 158, 176].map((cy, j) => {
                const w = j === 2 ? 14 : j === 1 || j === 3 ? 11 : 8;
                return (
                  <rect
                    key={cy}
                    x={cx - w / 2}
                    y={cy}
                    width={w}
                    height="12"
                    rx="1"
                    fill="var(--c-beam, #c2410c)"
                  />
                );
              })}
              <line x1={cx} y1="104" x2={cx} y2="196" stroke="var(--c-beam, #c2410c)" strokeWidth="1.5" />
              <text x={cx} y="212" textAnchor="middle" fill="var(--c-beam, #c2410c)" fontSize="9.5" fontWeight="700" fontFamily="monospace">
                TX{i + 1}
              </text>
            </g>
          ))}
          {/* Isolation wall */}
          <line x1="168" y1="96" x2="168" y2="218" stroke="var(--c-ink2, #78716c)" strokeWidth="1.6" strokeDasharray="3 3" />
          {/* 4 Dense RX series columns (cool cyan-blue = narrow RX beam) */}
          {[192, 214, 236, 258].map((cx, i) => (
            <g key={`rx-${cx}`}>
              {[104, 122, 140, 158, 176].map((cy, j) => {
                const w = j === 2 ? 14 : j === 1 || j === 3 ? 11 : 8;
                return (
                  <rect
                    key={cy}
                    x={cx - w / 2}
                    y={cy}
                    width={w}
                    height="12"
                    rx="1"
                    fill="#0284c7"
                  />
                );
              })}
              <line x1={cx} y1="104" x2={cx} y2="196" stroke="#0284c7" strokeWidth="1.5" />
              <text x={cx} y="212" textAnchor="middle" fill="#0284c7" fontSize="9" fontWeight="700" fontFamily="monospace">
                RX{i + 1}
              </text>
            </g>
          ))}
          <text x="160" y="228" textAnchor="middle" fill="var(--c-ink2, #57534e)" fontSize="9.5">
            列内贴片宽度“中宽端窄”实现切比雪夫低俯仰旁瓣
          </text>

          {/* Convolution arrow */}
          <text x="160" y="260" textAnchor="middle" fill="var(--c-ink, #1c1917)" fontSize="11" fontWeight="700">
            ↓ 空间卷积合成（3 × 4 = 12 等效均匀阵元） ↓
          </text>

          {/* Virtual 12-Element Uniform Array */}
          <rect x="30" y="276" width="260" height="122" rx="6" fill="var(--c-paper, #fff)" stroke="var(--c-phase, #0f766e)" strokeWidth="1.4" />
          <text x="160" y="298" textAnchor="middle" fill="var(--c-phase, #0f766e)" fontSize="10.5" fontWeight="700">
            虚拟孔径 L<tspan dy="2.5" fontSize="7.5">vir</tspan><tspan dy="-2.5"> = 6λ（水平角分辨率提升 3 倍）</tspan>
          </text>
          {Array.from({ length: 12 }, (_, idx) => {
            const x = 48 + idx * 20;
            return (
              <g key={idx}>
                <circle cx={x} cy="336" r="5.5" fill={idx < 4 ? 'var(--c-beam, #c2410c)' : idx < 8 ? 'var(--c-phase, #0f766e)' : '#6366f1'} />
                <text x={x} y="356" textAnchor="middle" fill="var(--c-ink2, #57534e)" fontSize="8.5" fontFamily="monospace">
                  {idx + 1}
                </text>
              </g>
            );
          })}
          <text x="160" y="382" textAnchor="middle" fill="var(--c-ink2, #57534e)" fontSize="9.5">
            仅 7 路物理 RF 通道即获得 12 单元高角分辨扫描能力
          </text>
          <text x="160" y="438" textAnchor="middle" fill="var(--c-ink2, #57534e)" fontSize="11">
            单颗 77 GHz MMIC 共板光刻 · 全球量产车载防撞雷达标准架构
          </text>

          {/* Right: Automotive 77 GHz AEB / ACC Front-Bumper Detection */}
          <text x="480" y="40" textAnchor="middle" fill="var(--c-ink, #1c1917)" fontSize="13" fontWeight="700">
            应用场景：汽车前保险杠 77 GHz AEB / ACC 防撞雷达
          </text>
          {/* Highway lanes */}
          <rect x="354" y="72" width="252" height="332" rx="8" fill="#334155" fillOpacity="0.09" />
          <line x1="480" y1="78" x2="480" y2="396" stroke="var(--c-ink2, #57534e)" strokeWidth="1.4" strokeDasharray="10 8" opacity="0.45" />
          {/* Wide TX illumination fan (warm orange) + Narrow RX high-angular-resolution beam (cool cyan-blue) */}
          <path d="M 480 286 L 368 164 L 592 164 Z" fill="#ea580c" fillOpacity="0.16" stroke="#ea580c" strokeWidth="1.4" strokeDasharray="4 3" />
          <path d="M 480 286 L 452 96 L 508 96 Z" fill="#0284c7" fillOpacity="0.26" stroke="#0284c7" strokeWidth="1.8" />
          <text x="556" y="196" textAnchor="middle" fill="#c2410c" fontSize="9.5" fontWeight="700">TX 宽发（广角照明）</text>
          <text x="546" y="116" textAnchor="middle" fill="#0369a1" fontSize="9.5" fontWeight="700">RX 窄收（高角分辨）</text>
          {/* Target Car Ahead */}
          <rect x="458" y="102" width="44" height="64" rx="10" fill="var(--c-paper, #fff)" stroke="var(--c-ink, #1c1917)" strokeWidth="1.8" />
          <text x="480" y="138" textAnchor="middle" fill="var(--c-ink2, #57534e)" fontSize="10">前车 (200 m)</text>
          {/* Adjacent lane cut-in vehicle */}
          <rect x="380" y="186" width="38" height="56" rx="8" fill="var(--c-paper, #fff)" stroke="#ea580c" strokeWidth="1.5" />
          <text x="399" y="218" textAnchor="middle" fill="#c2410c" fontSize="9">加塞车</text>
          {/* Ego Car with Front Bumper 77GHz Radar PCB */}
          <rect x="452" y="294" width="56" height="86" rx="12" fill="var(--c-paper, #fff)" stroke="var(--c-ink, #1c1917)" strokeWidth="2" />
          <rect x="462" y="286" width="36" height="9" rx="2" fill="#d97706" />
          <text x="480" y="344" textAnchor="middle" fill="var(--c-ink, #1c1917)" fontSize="10.5" fontWeight="700">保险杠内侧</text>
          <text x="480" y="360" textAnchor="middle" fill="#b45309" fontSize="9.5" fontFamily="monospace">77 GHz 3T4R</text>
          <text x="480" y="438" textAnchor="middle" fill="var(--c-ink2, #57534e)" fontSize="11">
            穿雾穿雨全天候测距测速测角 · λ = 3.9 mm 实现掌心尺寸高增益
          </text>
        </svg>
      );

    case 'pifa-hardware':
      return (
        <svg {...commonProps}>
          <rect width="640" height="480" fill="var(--c-sunk, #f4f1ea)" />
          <text x="320" y="38" textAnchor="middle" fill="var(--c-ink, #1c1917)" fontSize="13.5" fontWeight="700">
            λ/4 平面倒 F 天线（PIFA）立体解剖与双频谐振槽结构
          </text>

          {/* Isometric Ground Plane (PCB Motherboard) */}
          <polygon points="86,332 300,248 566,312 352,402" fill="#1e3a5f" fillOpacity="0.2" stroke="var(--c-ink, #1c1917)" strokeWidth="2" />
          <text x="448" y="346" fill="var(--c-ink, #1c1917)" fontSize="11" fontWeight="700">手机主板参考地 (GND)</text>

          {/* Shorting Wall (connects left edge of radiating patch to GND) */}
          <polygon points="154,204 218,178 218,284 154,310" fill="#b45309" fillOpacity="0.85" stroke="#78350f" strokeWidth="1.6" />
          <text x="128" y="266" textAnchor="end" fill="#b45309" fontSize="11" fontWeight="700">短路壁 (Short)</text>

          {/* Coaxial Feed Pin */}
          <line x1="252" y1="210" x2="252" y2="294" stroke="var(--c-phase, #0f766e)" strokeWidth="4.5" />
          <circle cx="252" cy="294" r="6" fill="var(--c-paper, #fff)" stroke="var(--c-phase, #0f766e)" strokeWidth="2" />
          <text x="276" y="274" fill="var(--c-phase, #0f766e)" fontSize="11" fontWeight="700">50 Ω 馈电探针</text>

          {/* Top Radiating Copper Plate with L-Slot for Dual-Band */}
          <polygon points="154,204 338,130 474,166 290,240" fill="#e59a5c" stroke="#7c2d12" strokeWidth="2" />
          {/* L-shaped tuning slot */}
          <path d="M 244 198 L 352 154 L 398 166" fill="none" stroke="var(--c-sunk, #f4f1ea)" strokeWidth="9" strokeLinecap="butt" />
          <path d="M 244 198 L 352 154 L 398 166" fill="none" stroke="#7c2d12" strokeWidth="1.2" />

          {/* Current paths */}
          <path d="M 244 212 C 304 192, 378 176, 434 176" fill="none" stroke="var(--c-beam, #c2410c)" strokeWidth="2.2" strokeDasharray="5 3" />
          <text x="454" y="138" fill="var(--c-beam, #c2410c)" fontSize="11" fontWeight="700">主枝节 L₁ ≈ λ₁/4 (低频)</text>
          <text x="288" y="122" fill="var(--c-phase, #0f766e)" fontSize="11" fontWeight="700">开槽副枝节 L₂ ≈ λ₂/4 (高频)</text>

          {/* Distance d callout */}
          <line x1="218" y1="246" x2="252" y2="246" stroke="var(--c-ink, #1c1917)" strokeWidth="1.4" />
          <text x="235" y="238" textAnchor="middle" fill="var(--c-ink, #1c1917)" fontSize="10" fontFamily="monospace">d</text>

          <text x="320" y="446" textAnchor="middle" fill="var(--c-ink2, #57534e)" fontSize="11">
            短路壁令有效谐振长度减半至 λ/4 · 调节间距 d 即完成 50 Ω 阻抗匹配
          </text>
        </svg>
      );

    case 'pifa-scene':
      return (
        <svg {...commonProps}>
          <rect width="640" height="480" fill="var(--c-sunk, #f4f1ea)" />
          <line x1="330" y1="28" x2="330" y2="452" stroke="var(--c-rule, rgba(0,0,0,0.12))" strokeDasharray="4 4" />

          {/* Left: 5G Smartphone Metallic Frame Multi-Antenna MIMO Layout */}
          <text x="165" y="40" textAnchor="middle" fill="var(--c-ink, #1c1917)" fontSize="13" fontWeight="700">
            场景一：5G 全面屏手机多频边框 MIMO 布局
          </text>
          <g transform="translate(88, 72)">
            {/* Phone chassis */}
            <rect x="0" y="0" width="154" height="314" rx="22" fill="var(--c-paper, #fff)" stroke="#475569" strokeWidth="5" />
            {/* Screen / Motherboard GND */}
            <rect x="14" y="24" width="126" height="266" rx="8" fill="#334155" fillOpacity="0.14" stroke="var(--c-rule2, #a8a29e)" />
            <text x="77" y="160" textAnchor="middle" fill="var(--c-ink2, #57534e)" fontSize="11" fontWeight="600">主板地平面 &amp; 电池</text>
            {/* Breakpoint slots in metal rim */}
            <rect x="-3" y="42" width="6" height="8" fill="var(--c-sunk, #f4f1ea)" />
            <rect x="151" y="42" width="6" height="8" fill="var(--c-sunk, #f4f1ea)" />
            <rect x="-3" y="264" width="6" height="8" fill="var(--c-sunk, #f4f1ea)" />
            <rect x="151" y="264" width="6" height="8" fill="var(--c-sunk, #f4f1ea)" />
            {/* Colored Active Rim Antennas */}
            <path d="M 18 0 L 136 0" stroke="var(--c-beam, #c2410c)" strokeWidth="5.5" strokeLinecap="round" />
            <path d="M 18 314 L 136 314" stroke="var(--c-beam, #c2410c)" strokeWidth="5.5" strokeLinecap="round" />
            <path d="M 0 62 L 0 124" stroke="var(--c-phase, #0f766e)" strokeWidth="5.5" strokeLinecap="round" />
            <path d="M 154 62 L 154 124" stroke="#6366f1" strokeWidth="5.5" strokeLinecap="round" />
            <path d="M 154 190 L 154 248" stroke="#d97706" strokeWidth="5.5" strokeLinecap="round" />
            {/* Callout text */}
            <text x="77" y="-8" textAnchor="middle" fill="var(--c-beam, #c2410c)" fontSize="10" fontWeight="700">Sub-6G 分集 / GPS</text>
            <text x="77" y="332" textAnchor="middle" fill="var(--c-beam, #c2410c)" fontSize="10" fontWeight="700">主蜂窝 5G 低/中频</text>
            <text x="-8" y="96" textAnchor="end" fill="var(--c-phase, #0f766e)" fontSize="9.5" fontWeight="700">Wi-Fi 6E</text>
            <text x="164" y="96" fill="#6366f1" fontSize="9.5" fontWeight="700">MIMO 3</text>
            <text x="164" y="222" fill="#d97706" fontSize="9.5" fontWeight="700">mmWave AiP</text>
          </g>
          <text x="165" y="438" textAnchor="middle" fill="var(--c-ink2, #57534e)" fontSize="11">
            金属中框开槽复用 + 解耦枝节 · 实现 4×4 MIMO 空间分集
          </text>

          {/* Right: Low-SAR Radiation Shielding Away from Human Head */}
          <text x="485" y="40" textAnchor="middle" fill="var(--c-ink, #1c1917)" fontSize="13" fontWeight="700">
            场景二：背向金属地屏蔽降低脑部 SAR
          </text>
          <g transform="translate(465, 240)">
            {/* Head outline */}
            <circle cx="-48" cy="-10" r="46" fill="var(--c-panel, #e7e2d7)" stroke="var(--c-ink2, #57534e)" strokeWidth="1.8" />
            <text x="-48" y="-6" textAnchor="middle" fill="var(--c-ink2, #57534e)" fontSize="11" fontWeight="600">人体头部</text>
            <text x="-48" y="12" textAnchor="middle" fill="var(--c-phase, #0f766e)" fontSize="10">低 SAR 区</text>
            {/* Phone cross-section beside ear */}
            <rect x="8" y="-44" width="12" height="72" rx="3" fill="#475569" />
            <rect x="20" y="-34" width="6" height="44" rx="1" fill="#d97706" />
            {/* Strong Outward Radiation Pattern */}
            <path d="M 26 -12 C 62 -76, 138 -56, 138 -12 C 138 32, 62 52, 26 -12 Z" fill="var(--c-beam, #c2410c)" fillOpacity="0.2" stroke="var(--c-beam, #c2410c)" strokeWidth="2" />
            <text x="86" y="-8" textAnchor="middle" fill="var(--c-beam, #c2410c)" fontSize="11" fontWeight="700">主辐射向外</text>
            <text x="14" y="48" textAnchor="middle" fill="var(--c-ink, #1c1917)" fontSize="10" fontWeight="600">主板屏蔽面</text>
          </g>
          <text x="485" y="438" textAnchor="middle" fill="var(--c-ink2, #57534e)" fontSize="11">
            贴片背靠主板参考地 · 将电磁能量导离人脑满足国标 SAR 限值
          </text>
        </svg>
      );

    case 'mimo-scene':
    default:
      return (
        <svg {...commonProps}>
          <defs>
            <linearGradient id="ms-sky" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#1e3a8a" stopOpacity="0.16" />
              <stop offset="100%" stopColor="var(--c-sunk, #f4f1ea)" />
            </linearGradient>
          </defs>
          <rect width="640" height="480" fill="url(#ms-sky)" />
          <text x="320" y="36" textAnchor="middle" fill="var(--c-ink, #1c1917)" fontSize="13.5" fontWeight="700">
            实际应用场景：城市 5G 宏基站 64T64R 三维多用户波束赋形（3D MU-MIMO）
          </text>

          {/* Ground baseline */}
          <rect x="0" y="388" width="640" height="92" fill="var(--c-panel, #e7e2d7)" />

          {/* 5G Macro Base Station Tower (Left) */}
          <g transform="translate(88, 128)">
            <path d="M -22 260 L -6 0 L 6 0 L 22 260 M -16 180 L 16 180 M -11 100 L 11 100" fill="none" stroke="var(--c-ink2, #57534e)" strokeWidth="2.4" />
            {/* 64T64R AAU Panel */}
            <rect x="8" y="-12" width="18" height="46" rx="3" fill="#0f766e" stroke="var(--c-ink, #1c1917)" strokeWidth="1.5" />
            <text x="6" y="-22" textAnchor="middle" fill="var(--c-ink, #1c1917)" fontSize="11" fontWeight="700">5G AAU (64T64R)</text>
          </g>

          {/* High-rise Urban Buildings (Right) */}
          <g fill="var(--c-paper, #fff)" stroke="var(--c-ink2, #57534e)" strokeWidth="1.5">
            <rect x="356" y="148" width="88" height="240" rx="2" />
            <rect x="468" y="96" width="108" height="292" rx="2" />
          </g>
          {/* Building window grids */}
          <g fill="var(--c-panel, #e7e2d7)">
            {[168, 204, 240, 276, 312].map((y) => (
              <React.Fragment key={y}>
                <rect x="372" y={y} width="22" height="16" />
                <rect x="406" y={y} width="22" height="16" />
              </React.Fragment>
            ))}
            {[116, 152, 188, 224, 260, 296, 332].map((y) => (
              <React.Fragment key={y}>
                <rect x="486" y={y} width="28" height="18" />
                <rect x="530" y={y} width="28" height="18" />
              </React.Fragment>
            ))}
          </g>

          {/* 3 Independent Spatial Beams (3D Elevation + Azimuth) */}
          {/* Beam 1: High-floor user */}
          <path d="M 116 140 L 468 112 L 468 144 Z" fill="var(--c-beam, #c2410c)" fillOpacity="0.22" stroke="var(--c-beam, #c2410c)" strokeWidth="1.5" />
          <circle cx="496" cy="126" r="6" fill="var(--c-beam, #c2410c)" />
          <text x="308" y="114" textAnchor="middle" fill="var(--c-beam, #c2410c)" fontSize="10.5" fontWeight="700">高楼层仰角波束 · 用户 A</text>

          {/* Beam 2: Mid-floor office */}
          <path d="M 116 144 L 356 218 L 356 254 Z" fill="var(--c-phase, #0f766e)" fillOpacity="0.22" stroke="var(--c-phase, #0f766e)" strokeWidth="1.5" />
          <circle cx="382" cy="244" r="6" fill="var(--c-phase, #0f766e)" />
          <text x="272" y="198" textAnchor="middle" fill="var(--c-phase, #0f766e)" fontSize="10.5" fontWeight="700">同频空分复用 · 用户 B</text>

          {/* Beam 3: Street Connected Vehicle */}
          <path d="M 116 150 L 236 376 L 288 376 Z" fill="#6366f1" fillOpacity="0.2" stroke="#6366f1" strokeWidth="1.5" />
          {/* Street vehicle */}
          <rect x="234" y="366" width="54" height="22" rx="6" fill="#4f46e5" />
          <text x="262" y="406" textAnchor="middle" fill="#4f46e5" fontSize="10.5" fontWeight="700">地面移动车联网 · 用户 C</text>

          <text x="320" y="446" textAnchor="middle" fill="var(--c-ink2, #57534e)" fontSize="11">
            ±45° 双极化阵列同步生成多条独立 3D 窄波束 · 频谱效率提升 5–10 倍
          </text>
        </svg>
      );

    case 'monopole-scene':
      return (
        <svg {...commonProps}>
          <rect width="640" height="480" fill="var(--c-sunk, #f4f1ea)" />
          <line x1="320" y1="28" x2="320" y2="452" stroke="var(--c-rule, rgba(0,0,0,0.12))" strokeDasharray="4 4" />

          {/* Left: PEC Image Principle & Radiation Lobe */}
          <text x="160" y="40" textAnchor="middle" fill="var(--c-ink, #1c1917)" fontSize="13" fontWeight="700">
            物理机理：镜像电流与上半空间聚焦
          </text>
          {/* PEC Ground Plane */}
          <rect x="42" y="252" width="236" height="10" rx="2" fill="#475569" />
          <text x="276" y="244" textAnchor="end" fill="var(--c-ink2, #57534e)" fontSize="10" fontFamily="monospace">PEC 导电地网</text>
          {/* Upper Hemisphere Radiation Lobe */}
          <path
            d="M 160 252 C 74 250, 56 178, 92 126 C 122 86, 152 152, 160 252 Z"
            fill="var(--c-beam, #c2410c)"
            fillOpacity="0.16"
            stroke="var(--c-beam, #c2410c)"
            strokeWidth="1.8"
          />
          <path
            d="M 160 252 C 246 250, 264 178, 228 126 C 198 86, 168 152, 160 252 Z"
            fill="var(--c-beam, #c2410c)"
            fillOpacity="0.16"
            stroke="var(--c-beam, #c2410c)"
            strokeWidth="1.8"
          />
          {/* Real Monopole Rod */}
          <line x1="160" y1="252" x2="160" y2="124" stroke="#b45309" strokeWidth="5" strokeLinecap="round" />
          <circle cx="160" cy="248" r="5" fill="#d97706" />
          <text x="172" y="156" fill="var(--c-ink, #1c1917)" fontSize="10.5" fontWeight="700">实振子 λ/4 (+I)</text>
          {/* Virtual Image Below Ground */}
          <line x1="160" y1="262" x2="160" y2="386" stroke="var(--c-phase, #0f766e)" strokeWidth="4" strokeDasharray="6 4" strokeLinecap="round" />
          <text x="172" y="344" fill="var(--c-phase, #0f766e)" fontSize="10.5" fontWeight="700">虚镜像 λ/4 (+I)</text>
          <text x="160" y="408" textAnchor="middle" fill="var(--c-ink2, #57534e)" fontSize="10" fontFamily="monospace">
            Z<tspan dy="2.5" fontSize="7.5">in</tspan><tspan dy="-2.5"> = 36.5 Ω · D</tspan><tspan dy="2.5" fontSize="7.5">max</tspan><tspan dy="-2.5"> = 5.16 dBi (+3 dB)</tspan>
          </text>
          <text x="160" y="438" textAnchor="middle" fill="var(--c-ink2, #57534e)" fontSize="11">
            下半空间零辐射 · 能量全部折返上半空间
          </text>

          {/* Right: Vehicle Roof & Maritime Vessel Omni Coverage */}
          <text x="480" y="40" textAnchor="middle" fill="var(--c-ink, #1c1917)" fontSize="13" fontWeight="700">
            工程场景：车载与舰船 360° 全向覆盖
          </text>
          {/* Vehicle Roof Silhouette */}
          <g transform="translate(362, 166)">
            <path d="M 16 50 L 38 14 L 154 14 L 188 50 Z" fill="var(--c-paper, #fff)" stroke="var(--c-ink2, #57534e)" strokeWidth="1.8" />
            <rect x="6" y="48" width="218" height="32" rx="9" fill="#334155" />
            <circle cx="52" cy="82" r="14" fill="#0f172a" stroke="#94a3b8" strokeWidth="3" />
            <circle cx="178" cy="82" r="14" fill="#0f172a" stroke="#94a3b8" strokeWidth="3" />
            {/* Roof Whip Monopole */}
            <line x1="112" y1="14" x2="112" y2="-56" stroke="#b45309" strokeWidth="3.5" strokeLinecap="round" />
            <circle cx="112" cy="14" r="4" fill="#d97706" />
            {/* Horizontal 360° Omni Waves */}
            <ellipse cx="112" cy="-22" rx="76" ry="18" fill="none" stroke="var(--c-beam, #c2410c)" strokeWidth="1.6" strokeDasharray="5 3" />
            <ellipse cx="112" cy="-22" rx="108" ry="26" fill="none" stroke="var(--c-beam, #c2410c)" strokeWidth="1.2" opacity="0.55" />
            <text x="112" y="-66" textAnchor="middle" fill="var(--c-beam, #c2410c)" fontSize="10.5" fontWeight="700">金属车顶充当自然镜像地网</text>
          </g>
          {/* Maritime Mast Scenario */}
          <g transform="translate(362, 314)">
            <path d="M 10 46 Q 116 32 224 46" fill="none" stroke="var(--c-phase, #0f766e)" strokeWidth="2" />
            <polygon points="36,42 198,42 184,64 52,64" fill="#475569" />
            <rect x="92" y="18" width="46" height="24" rx="2" fill="var(--c-paper, #fff)" stroke="#475569" strokeWidth="1.4" />
            <line x1="115" y1="18" x2="115" y2="-28" stroke="#0f766e" strokeWidth="3" />
            <text x="115" y="-36" textAnchor="middle" fill="var(--c-phase, #0f766e)" fontSize="10.5" fontWeight="700">舰船 VHF 垂直极化地表面波远距通信</text>
          </g>
          <text x="480" y="438" textAnchor="middle" fill="var(--c-ink2, #57534e)" fontSize="11">
            无需 Balun · 水平 360° 无盲区覆盖移动目标
          </text>
        </svg>
      );

    case 'lpda-scene':
      return (
        <svg {...commonProps}>
          <rect width="640" height="480" fill="var(--c-sunk, #f4f1ea)" />
          <line x1="320" y1="28" x2="320" y2="452" stroke="var(--c-rule, rgba(0,0,0,0.12))" strokeDasharray="4 4" />

          {/* Left: Sliding Active Region Principle */}
          <text x="160" y="40" textAnchor="middle" fill="var(--c-ink, #1c1917)" fontSize="13" fontWeight="700">
            工作原理：频率滑动的“λ/2 活动区”
          </text>
          {/* Twin Boom */}
          <line x1="48" y1="226" x2="276" y2="226" stroke="var(--c-ink2, #57534e)" strokeWidth="3.5" />
          {/* Tapering Dipole Elements */}
          {[
            { x: 64, h: 124, active: 'low' },
            { x: 94, h: 102, active: 'low' },
            { x: 124, h: 84, active: 'mid' },
            { x: 154, h: 68, active: 'mid' },
            { x: 184, h: 54, active: 'mid' },
            { x: 214, h: 42, active: 'high' },
            { x: 244, h: 32, active: 'high' },
            { x: 268, h: 24, active: 'high' },
          ].map((el) => (
            <line
              key={el.x}
              x1={el.x}
              y1={226 - el.h}
              x2={el.x}
              y2={226 + el.h}
              stroke={el.active === 'mid' ? 'var(--c-beam, #c2410c)' : 'var(--c-ink, #1c1917)'}
              strokeWidth={el.active === 'mid' ? 4 : 2.5}
              strokeLinecap="round"
            />
          ))}
          {/* Active Region Highlight Box */}
          <rect
            x="114"
            y="128"
            width="80"
            height="196"
            rx="6"
            fill="var(--c-beam, #c2410c)"
            fillOpacity="0.12"
            stroke="var(--c-beam, #c2410c)"
            strokeWidth="1.6"
            strokeDasharray="5 3"
          />
          <text x="154" y="114" textAnchor="middle" fill="var(--c-beam, #c2410c)" fontSize="10.5" fontWeight="700">当前 f₀ 活动区 (~λ/2)</text>
          <text x="74" y="374" textAnchor="middle" fill="var(--c-ink2, #57534e)" fontSize="10">低频长端</text>
          <text x="74" y="388" textAnchor="middle" fill="var(--c-ink2, #57534e)" fontSize="9.5">(充当反射器)</text>
          <text x="246" y="374" textAnchor="middle" fill="var(--c-phase, #0f766e)" fontSize="10">高频短端</text>
          <text x="246" y="388" textAnchor="middle" fill="var(--c-phase, #0f766e)" fontSize="9.5">(馈电入口 →)</text>
          {/* Radiation direction arrow */}
          <path d="M 198 226 L 302 226" stroke="var(--c-beam, #c2410c)" strokeWidth="2.2" />
          <polygon points="306,226 296,220 296,232" fill="var(--c-beam, #c2410c)" />
          <text x="160" y="438" textAnchor="middle" fill="var(--c-ink2, #57534e)" fontSize="11">
            交叉倒相馈电迫使电磁波朝短振子端射传播
          </text>

          {/* Right: EMC Chamber & Spectrum Monitoring Applications */}
          <text x="480" y="40" textAnchor="middle" fill="var(--c-ink, #1c1917)" fontSize="13" fontWeight="700">
            应用场景：EMC 扫频认证与频谱监测
          </text>
          {/* EMC Test Setup */}
          <rect x="348" y="80" width="264" height="154" rx="6" fill="var(--c-paper, #fff)" stroke="var(--c-rule, rgba(0,0,0,0.14))" />
          <text x="480" y="102" textAnchor="middle" fill="var(--c-ink, #1c1917)" fontSize="11" fontWeight="700">3 米法 EMC 辐射骚扰全频段扫频（30 MHz–3 GHz）</text>
          {/* EUT on turntable */}
          <rect x="372" y="148" width="54" height="44" rx="4" fill="#334155" />
          <text x="399" y="174" textAnchor="middle" fill="#f8fafc" fontSize="10" fontWeight="700">EUT</text>
          <line x1="399" y1="192" x2="399" y2="220" stroke="#64748b" strokeWidth="3" />
          {/* LPDA on Tripod */}
          <g transform="translate(534, 170)">
            <line x1="-22" y1="0" x2="36" y2="0" stroke="var(--c-beam, #c2410c)" strokeWidth="3" />
            <line x1="-14" y1="-8" x2="-14" y2="8" stroke="var(--c-beam, #c2410c)" strokeWidth="2.2" />
            <line x1="2" y1="-16" x2="2" y2="16" stroke="var(--c-beam, #c2410c)" strokeWidth="2.2" />
            <line x1="18" y1="-24" x2="18" y2="24" stroke="var(--c-beam, #c2410c)" strokeWidth="2.2" />
            <line x1="32" y1="-30" x2="32" y2="30" stroke="var(--c-beam, #c2410c)" strokeWidth="2.2" />
            <line x1="10" y1="0" x2="10" y2="50" stroke="#64748b" strokeWidth="3" />
          </g>
          {/* EMI Wave */}
          <path d="M 432 170 Q 454 154 476 170 T 512 170" fill="none" stroke="var(--c-phase, #0f766e)" strokeWidth="2" strokeDasharray="4 3" />

          {/* Broadband Flat Gain Curve */}
          <rect x="348" y="254" width="264" height="148" rx="6" fill="var(--c-paper, #fff)" stroke="var(--c-rule, rgba(0,0,0,0.14))" />
          <text x="480" y="276" textAnchor="middle" fill="var(--c-ink, #1c1917)" fontSize="11" fontWeight="700">增益带宽对比：LPDA 平坦超宽带 vs 八木窄带</text>
          {/* Axes */}
          <line x1="376" y1="376" x2="594" y2="376" stroke="var(--c-ink2, #57534e)" strokeWidth="1.2" />
          <line x1="376" y1="292" x2="376" y2="376" stroke="var(--c-ink2, #57534e)" strokeWidth="1.2" />
          {/* Narrow Yagi peak */}
          <path d="M 384 372 Q 436 370 452 300 Q 468 370 518 372" fill="none" stroke="var(--c-ink2, #78716c)" strokeWidth="1.8" strokeDasharray="4 3" />
          <text x="452" y="294" textAnchor="middle" fill="var(--c-ink2, #57534e)" fontSize="9.5">八木 (高增益窄带)</text>
          {/* Flat LPDA plateau */}
          <path d="M 384 370 L 402 328 L 570 326 L 588 370" fill="none" stroke="var(--c-beam, #c2410c)" strokeWidth="2.6" />
          <text x="530" y="318" textAnchor="middle" fill="var(--c-beam, #c2410c)" fontSize="10" fontWeight="700">LPDA (10:1 平坦宽带)</text>
          <text x="485" y="394" textAnchor="middle" fill="var(--c-ink2, #57534e)" fontSize="9.5" fontFamily="monospace">频率对数轴 log(f)</text>

          <text x="480" y="438" textAnchor="middle" fill="var(--c-ink2, #57534e)" fontSize="11">
            单副覆盖多倍频程 · 电磁兼容测试与宽带频谱监测核心装备
          </text>
        </svg>
      );

    case 'chamber-scene':
      return (
        <svg {...commonProps}>
          <rect width="640" height="480" fill="var(--c-sunk, #f4f1ea)" />
          <text x="320" y="36" textAnchor="middle" fill="var(--c-ink, #1c1917)" fontSize="13.5" fontWeight="700">
            现代天线测量三大体制：远场 · 紧缩场（CATR）· 平面近场扫描
          </text>

          {/* Row 1: Direct Far-Field Range */}
          <rect x="34" y="56" width="572" height="114" rx="6" fill="var(--c-paper, #fff)" stroke="var(--c-rule, rgba(0,0,0,0.14))" />
          <text x="52" y="78" fill="var(--c-ink, #1c1917)" fontSize="11.5" fontWeight="700">① 经典远场暗室（R ≥ 2D²/λ）</text>
          <text x="588" y="78" textAnchor="end" fill="var(--c-ink2, #57534e)" fontSize="10" fontFamily="monospace">相位误差 ≤ 22.5°</text>
          <polygon points="74,116 106,104 106,128" fill="#d97706" />
          <text x="90" y="148" textAnchor="middle" fill="var(--c-ink2, #57534e)" fontSize="9.5">源喇叭</text>
          {/* Spherical wave flattening to plane */}
          <path d="M 150 96 Q 162 116 150 136" fill="none" stroke="var(--c-beam, #c2410c)" strokeWidth="1.5" />
          <path d="M 270 92 Q 278 116 270 140" fill="none" stroke="var(--c-beam, #c2410c)" strokeWidth="1.5" />
          <path d="M 412 90 Q 416 116 412 142" fill="none" stroke="var(--c-phase, #0f766e)" strokeWidth="2" />
          <line x1="112" y1="116" x2="486" y2="116" stroke="var(--c-rule2, #a8a29e)" strokeDasharray="4 4" />
          <rect x="498" y="94" width="22" height="44" rx="3" fill="var(--c-phase, #0f766e)" />
          <text x="556" y="120" fill="var(--c-phase, #0f766e)" fontSize="10.5" fontWeight="700">待测 AUT</text>
          <text x="296" y="156" textAnchor="middle" fill="var(--c-ink2, #57534e)" fontSize="10">适用中小口径 · 大口径高频时暗室长度可达百米级</text>

          {/* Row 2: Compact Antenna Test Range (CATR) */}
          <rect x="34" y="186" width="572" height="114" rx="6" fill="var(--c-paper, #fff)" stroke="var(--c-rule, rgba(0,0,0,0.14))" />
          <text x="52" y="208" fill="var(--c-ink, #1c1917)" fontSize="11.5" fontWeight="700">② 紧缩场暗室（CATR · 锯齿边偏置抛物反射面）</text>
          <text x="588" y="208" textAnchor="end" fill="var(--c-beam, #c2410c)" fontSize="10" fontFamily="monospace">数米内直接生成平面波</text>
          {/* Serrated Offset Reflector */}
          <path d="M 118 218 Q 84 252 118 286" fill="none" stroke="var(--c-ink, #1c1917)" strokeWidth="4.5" strokeLinecap="round" />
          <polygon points="184,274 206,266 206,282" fill="#d97706" />
          <g stroke="var(--c-beam, #c2410c)" strokeWidth="1.5" strokeDasharray="4 3">
            <line x1="184" y1="274" x2="112" y2="226" />
            <line x1="184" y1="274" x2="104" y2="252" />
            <line x1="184" y1="274" x2="114" y2="278" />
          </g>
          {/* Parallel collimated rays */}
          <g stroke="var(--c-phase, #0f766e)" strokeWidth="1.8">
            <line x1="112" y1="226" x2="472" y2="226" />
            <line x1="104" y1="252" x2="472" y2="252" />
            <line x1="114" y1="278" x2="472" y2="278" />
          </g>
          {/* Quiet Zone box */}
          <rect x="386" y="220" width="118" height="66" rx="4" fill="var(--c-phase, #0f766e)" fillOpacity="0.12" stroke="var(--c-phase, #0f766e)" strokeDasharray="4 3" />
          <text x="445" y="257" textAnchor="middle" fill="var(--c-phase, #0f766e)" fontSize="10.5" fontWeight="700">静区 (Quiet Zone)</text>
          <text x="556" y="256" textAnchor="middle" fill="var(--c-ink2, #57534e)" fontSize="10">星载/5G AAU</text>

          {/* Row 3: Planar Near-Field Scanner */}
          <rect x="34" y="316" width="572" height="114" rx="6" fill="var(--c-paper, #fff)" stroke="var(--c-rule, rgba(0,0,0,0.14))" />
          <text x="52" y="338" fill="var(--c-ink, #1c1917)" fontSize="11.5" fontWeight="700">③ 平面近场扫描（Δ ≤ λ/2 · 2D FFT 近远场变换）</text>
          <text x="588" y="338" textAnchor="end" fill="var(--c-phase, #0f766e)" fontSize="10" fontFamily="monospace">间距仅 3–5λ</text>
          <rect x="88" y="352" width="24" height="60" rx="3" fill="var(--c-beam, #c2410c)" />
          <text x="100" y="424" textAnchor="middle" fill="var(--c-beam, #c2410c)" fontSize="9.5" fontWeight="700">大口径 AUT</text>
          {/* XY Scanner Rail */}
          <line x1="184" y1="348" x2="184" y2="418" stroke="var(--c-ink, #1c1917)" strokeWidth="3" />
          <polygon points="180,382 162,374 162,390" fill="var(--c-phase, #0f766e)" />
          <text x="148" y="366" textAnchor="middle" fill="var(--c-ink2, #57534e)" fontSize="9.5">3–5λ</text>
          {/* Processing pipeline */}
          <path d="M 206 382 L 260 382" stroke="var(--c-ink2, #57534e)" strokeWidth="1.8" />
          <rect x="266" y="362" width="128" height="40" rx="4" fill="var(--c-sunk, #f4f1ea)" stroke="var(--c-phase, #0f766e)" strokeWidth="1.5" />
          <text x="330" y="386" textAnchor="middle" fill="var(--c-ink, #1c1917)" fontSize="10.5" fontWeight="700">2D FFT 平面波谱</text>
          <path d="M 400 382 L 450 382" stroke="var(--c-ink2, #57534e)" strokeWidth="1.8" />
          <rect x="456" y="362" width="124" height="40" rx="4" fill="var(--c-sunk, #f4f1ea)" stroke="var(--c-beam, #c2410c)" strokeWidth="1.5" />
          <text x="518" y="386" textAnchor="middle" fill="var(--c-beam, #c2410c)" fontSize="10.5" fontWeight="700">3D 远场方向图</text>

          <text x="320" y="456" textAnchor="middle" fill="var(--c-ink2, #57534e)" fontSize="11">
            所有体制均以四周碳载尖劈吸波材料隔离外界干扰与壁面多径反射
          </text>
        </svg>
      );

    case 'offset-dish-scene':
      return (
        <svg {...commonProps}>
          <rect width="640" height="480" fill="var(--c-sunk, #f4f1ea)" />
          <line x1="320" y1="28" x2="320" y2="452" stroke="var(--c-rule, rgba(0,0,0,0.12))" strokeDasharray="4 4" />

          {/* Left: Parent Parabola Cutaway & Zero-Blockage Optics */}
          <text x="160" y="40" textAnchor="middle" fill="var(--c-ink, #1c1917)" fontSize="13" fontWeight="700">
            几何机理：母抛物面偏置截角与零遮挡
          </text>
          {/* Dashed lower half of parent parabola (discarded) */}
          <path
            d="M 104 268 Q 74 328 118 394"
            fill="none"
            stroke="var(--c-ink2, #78716c)"
            strokeWidth="1.8"
            strokeDasharray="5 4"
            opacity="0.55"
          />
          <text x="64" y="366" fill="var(--c-ink2, #78716c)" fontSize="9.5">母抛物面</text>
          <text x="64" y="380" fill="var(--c-ink2, #78716c)" fontSize="9.5">(截去下翼)</text>

          {/* Active Upper Offset Parabolic Section (Solid) */}
          <path
            d="M 124 88 Q 84 166 104 268"
            fill="none"
            stroke="var(--c-ink, #1c1917)"
            strokeWidth="5"
            strokeLinecap="round"
          />
          {/* Parent Axis */}
          <line x1="68" y1="290" x2="292" y2="290" stroke="var(--c-rule2, #a8a29e)" strokeDasharray="4 4" />
          {/* Focal Point F & Feed Horn Below Beam */}
          <polygon points="196,290 220,278 214,302" fill="#d97706" stroke="#78350f" strokeWidth="1.2" />
          <text x="208" y="324" textAnchor="middle" fill="#b45309" fontSize="10.5" fontWeight="700">偏置 LNB 焦点 F</text>
          <text x="208" y="338" textAnchor="middle" fill="var(--c-ink2, #57534e)" fontSize="9.5">位于出射波束下方</text>

          {/* Feed-to-Dish Rays */}
          <g stroke="var(--c-beam, #c2410c)" strokeWidth="1.4" strokeDasharray="4 3">
            <line x1="196" y1="290" x2="116" y2="112" />
            <line x1="196" y1="290" x2="96" y2="178" />
            <line x1="196" y1="290" x2="101" y2="246" />
          </g>
          {/* Unobstructed Parallel Outgoing Collimated Plane Wave */}
          <g stroke="var(--c-phase, #0f766e)" strokeWidth="2">
            <line x1="116" y1="112" x2="286" y2="112" />
            <line x1="96" y1="178" x2="286" y2="178" />
            <line x1="101" y1="246" x2="286" y2="246" />
          </g>
          <g fill="var(--c-phase, #0f766e)">
            <polygon points="292,112 282,107 282,117" />
            <polygon points="292,178 282,173 282,183" />
            <polygon points="292,246 282,241 282,251" />
          </g>
          <rect x="198" y="130" width="90" height="36" rx="4" fill="var(--c-paper, #fff)" fillOpacity="0.92" stroke="var(--c-phase, #0f766e)" strokeWidth="1.2" />
          <text x="243" y="146" textAnchor="middle" fill="var(--c-phase, #0f766e)" fontSize="10" fontWeight="700">η<tspan dy="2.5" fontSize="7.5">b</tspan><tspan dy="-2.5"> = 100%</tspan></text>
          <text x="243" y="160" textAnchor="middle" fill="var(--c-ink2, #57534e)" fontSize="9">零馈源与撑杆遮挡</text>
          <text x="160" y="438" textAnchor="middle" fill="var(--c-ink2, #57534e)" fontSize="11">
            馈源移出辐射口径区 · 第一旁瓣较前馈对称锅压低 4–6 dB
          </text>

          {/* Right: Rooftop Satellite DTH / VSAT Deployment */}
          <text x="480" y="40" textAnchor="middle" fill="var(--c-ink, #1c1917)" fontSize="13" fontWeight="700">
            应用场景：Ku/Ka 卫星广播与 VSAT 宽带站
          </text>
          {/* GEO Satellite top-right */}
          <g transform="translate(556, 98)">
            <rect x="-12" y="-8" width="24" height="16" rx="2" fill="#334155" />
            <rect x="-44" y="-6" width="28" height="12" fill="#2563eb" fillOpacity="0.7" />
            <rect x="16" y="-6" width="28" height="12" fill="#2563eb" fillOpacity="0.7" />
            <text x="0" y="24" textAnchor="middle" fill="var(--c-ink2, #57534e)" fontSize="9.5" fontWeight="600">同步卫星 35 786 km</text>
          </g>
          {/* Downlink beam */}
          <path d="M 544 114 L 418 258 L 444 274 Z" fill="var(--c-phase, #0f766e)" fillOpacity="0.16" stroke="var(--c-phase, #0f766e)" strokeWidth="1.5" strokeDasharray="5 3" />
          {/* Rooftop Building & Offset Dish */}
          <rect x="356" y="316" width="248" height="86" rx="4" fill="var(--c-paper, #fff)" stroke="var(--c-rule, rgba(0,0,0,0.16))" />
          <text x="480" y="352" textAnchor="middle" fill="var(--c-ink, #1c1917)" fontSize="11" fontWeight="700">屋顶 / 阳台 Ku 频段偏置天线</text>
          <text x="480" y="372" textAnchor="middle" fill="var(--c-ink2, #57534e)" fontSize="10">碟面近乎直立 · 天然防积雪积水 · 紧缩场亦采用偏置面</text>
          {/* Offset Dish Icon on Rooftop */}
          <g transform="translate(412, 266)">
            <line x1="0" y1="50" x2="0" y2="8" stroke="#475569" strokeWidth="4" />
            <path d="M 4 -34 Q -10 2 8 34" fill="none" stroke="var(--c-ink, #1c1917)" strokeWidth="4.5" strokeLinecap="round" />
            <path d="M 4 22 L 36 16" stroke="#64748b" strokeWidth="2.5" />
            <circle cx="38" cy="14" r="5" fill="#d97706" />
          </g>
          <text x="480" y="438" textAnchor="middle" fill="var(--c-ink2, #57534e)" fontSize="11">
            中小口径（0.6–2.4 m）性价比之王 · 兼顾高口径效率与低旁瓣
          </text>
        </svg>
      );

    case 'slot-waveguide-scene':
      return (
        <svg {...commonProps}>
          <rect width="640" height="480" fill="var(--c-sunk, #f4f1ea)" />
          <line x1="320" y1="28" x2="320" y2="452" stroke="var(--c-rule, rgba(0,0,0,0.12))" strokeDasharray="4 4" />

          {/* Left: Alternating Tapered Offset Broad-Wall Slots (Taylor Weighting) */}
          <text x="160" y="40" textAnchor="middle" fill="var(--c-ink, #1c1917)" fontSize="13" fontWeight="700">
            机理：左右交替偏置 ±xₙ 与泰勒幅度加权
          </text>
          {/* Waveguide Broad Wall Top View */}
          <rect x="86" y="76" width="148" height="304" rx="4" fill="#cbd5e1" fillOpacity="0.45" stroke="var(--c-ink, #1c1917)" strokeWidth="2" />
          {/* Longitudinal Centerline */}
          <line x1="160" y1="70" x2="160" y2="386" stroke="var(--c-ink2, #57534e)" strokeWidth="1.2" strokeDasharray="5 4" />
          <text x="160" y="65" textAnchor="middle" fill="var(--c-ink2, #57534e)" fontSize="9.5" fontFamily="monospace">中轴线 x = 0（壁电流为零，严禁开缝）</text>
          {/* Taylor Amplitude Envelope Curves along left & right */}
          <path d="M 148 92 Q 112 228 148 364" fill="none" stroke="var(--c-beam, #c2410c)" strokeWidth="1.2" strokeDasharray="4 3" opacity="0.65" />
          <path d="M 172 92 Q 208 228 172 364" fill="none" stroke="var(--c-phase, #0f766e)" strokeWidth="1.2" strokeDasharray="4 3" opacity="0.65" />
          {/* Alternating Tapered-Offset Longitudinal Slots (small offset at ends, largest in middle!) */}
          {[
            { y: 102, side: -1, offset: 12, label: '−x₁' },
            { y: 152, side: 1, offset: 24, label: '+x₂' },
            { y: 202, side: -1, offset: 36, label: '−x₃' },
            { y: 252, side: 1, offset: 36, label: '+x₄' },
            { y: 302, side: -1, offset: 24, label: '−x₅' },
            { y: 352, side: 1, offset: 12, label: '+x₆' },
          ].map((slot) => (
            <g key={slot.y}>
              <rect
                x={160 + slot.side * slot.offset - 4}
                y={slot.y - 16}
                width="8"
                height="32"
                rx="3"
                fill={slot.side < 0 ? 'var(--c-beam, #c2410c)' : 'var(--c-phase, #0f766e)'}
                stroke="#1c1917"
                strokeOpacity="0.4"
                strokeWidth="1"
              />
              <text
                x={slot.side < 0 ? 64 : 256}
                y={slot.y + 4}
                textAnchor="middle"
                fill={slot.side < 0 ? 'var(--c-beam, #c2410c)' : 'var(--c-phase, #0f766e)'}
                fontSize="10"
                fontWeight="700"
                fontFamily="monospace"
              >
                {slot.label}
              </text>
            </g>
          ))}
          {/* Spacing d = lambda_g0/2 bracket */}
          <line x1="274" y1="152" x2="274" y2="202" stroke="var(--c-ink, #1c1917)" strokeWidth="1.4" />
          <line x1="268" y1="152" x2="280" y2="152" stroke="var(--c-ink, #1c1917)" strokeWidth="1.2" />
          <line x1="268" y1="202" x2="280" y2="202" stroke="var(--c-ink, #1c1917)" strokeWidth="1.2" />
          <text x="284" y="180" fill="var(--c-ink, #1c1917)" fontSize="9.5" fontFamily="monospace">λg/2</text>
          <text x="160" y="406" textAnchor="middle" fill="var(--c-phase, #0f766e)" fontSize="10.5" fontWeight="700">
            gₙ ∝ sin²(πxₙ/a) · 居中偏置大、两端小 → 泰勒低副瓣
          </text>
          <text x="160" y="438" textAnchor="middle" fill="var(--c-ink2, #57534e)" fontSize="11">
            交替偏置抵消 180° 反相 · 调控偏心距直接实现幅度加权
          </text>

          {/* Right: Marine Rotating Navigation Radar & Frequency Scanning */}
          <text x="480" y="40" textAnchor="middle" fill="var(--c-ink, #1c1917)" fontSize="13" fontWeight="700">
            应用场景：船用导航扁条雷达与频率扫描
          </text>
          {/* Top card: Frequency Scanning Beam Squint */}
          <rect x="346" y="66" width="268" height="162" rx="6" fill="var(--c-paper, #fff)" stroke="var(--c-rule, rgba(0,0,0,0.14))" />
          <text x="480" y="86" textAnchor="middle" fill="var(--c-ink, #1c1917)" fontSize="11" fontWeight="700">波导色散频扫（Beam Squint）效应</text>
          <rect x="386" y="198" width="188" height="16" rx="2" fill="#64748b" />
          <path d="M 480 198 L 424 126 L 448 118 Z" fill="#6366f1" fillOpacity="0.22" stroke="#6366f1" strokeWidth="1.4" />
          <path d="M 480 198 L 468 116 L 492 116 Z" fill="var(--c-beam, #c2410c)" fillOpacity="0.28" stroke="var(--c-beam, #c2410c)" strokeWidth="1.8" />
          <path d="M 480 198 L 512 118 L 536 126 Z" fill="var(--c-phase, #0f766e)" fillOpacity="0.22" stroke="var(--c-phase, #0f766e)" strokeWidth="1.4" />
          <text x="412" y="128" textAnchor="end" fill="#6366f1" fontSize="9.5" fontWeight="700">f &lt; f₀</text>
          <text x="480" y="109" textAnchor="middle" fill="var(--c-beam, #c2410c)" fontSize="10" fontWeight="700">f = f₀ (边射)</text>
          <text x="548" y="128" fill="var(--c-phase, #0f766e)" fontSize="9.5" fontWeight="700">f &gt; f₀</text>

          {/* Bottom card: Marine Vessel Mast Open-Array Radar */}
          <rect x="346" y="246" width="268" height="158" rx="6" fill="var(--c-paper, #fff)" stroke="var(--c-rule, rgba(0,0,0,0.14))" />
          <text x="480" y="268" textAnchor="middle" fill="var(--c-ink, #1c1917)" fontSize="11" fontWeight="700">远洋舰船 X 波段旋转扁条导航雷达</text>
          <g transform="translate(480, 314)">
            <rect x="-56" y="-8" width="112" height="14" rx="4" fill="#d97706" stroke="#78350f" strokeWidth="1.4" />
            <rect x="-12" y="6" width="24" height="18" rx="2" fill="#475569" />
            <line x1="0" y1="24" x2="0" y2="56" stroke="#475569" strokeWidth="4" />
            <ellipse cx="0" cy="-2" rx="92" ry="18" fill="none" stroke="var(--c-phase, #0f766e)" strokeWidth="1.5" strokeDasharray="5 3" />
            <text x="0" y="72" textAnchor="middle" fill="var(--c-ink2, #57534e)" fontSize="10">水平窄波束（1°–2°）分辨航道浮标 · 抗大风阻</text>
          </g>
          <text x="480" y="438" textAnchor="middle" fill="var(--c-ink2, #57534e)" fontSize="11">
            船用导航雷达、机载气象雷达与平板星载 SAR 的核心辐射体
          </text>
        </svg>
      );

    case 'planar-spiral-hardware': {
      // Exact mathematical Archimedean spiral (r = a*phi) & Equiangular spiral (r = r0 * exp(a*phi))
      const archArm1: string[] = [];
      const archArm2: string[] = [];
      for (let i = 0; i <= 180; i++) {
        const phi = 0.25 + (i / 180) * 6.5 * Math.PI;
        const r = 4.2 + 4.35 * phi;
        const x1 = 160 + r * Math.cos(phi);
        const y1 = 232 + r * Math.sin(phi);
        const x2 = 160 - r * Math.cos(phi);
        const y2 = 232 - r * Math.sin(phi);
        archArm1.push(`${i === 0 ? 'M' : 'L'} ${x1.toFixed(1)} ${y1.toFixed(1)}`);
        archArm2.push(`${i === 0 ? 'M' : 'L'} ${x2.toFixed(1)} ${y2.toFixed(1)}`);
      }
      // Equiangular self-complementary 90-degree widening arm polygons
      const buildEquiArm = (angleOffset: number) => {
        const outer: string[] = [];
        const inner: string[] = [];
        const a = 0.255;
        const r0 = 7;
        const steps = 120;
        const maxPhi = 3.2 * Math.PI;
        for (let i = 0; i <= steps; i++) {
          const phi = (i / steps) * maxPhi;
          const rOuter = Math.min(102, r0 * Math.exp(a * phi));
          const rInner = Math.min(102, r0 * Math.exp(a * Math.max(0, phi - Math.PI / 2)));
          outer.push(`${(480 + rOuter * Math.cos(phi + angleOffset)).toFixed(1)},${(232 + rOuter * Math.sin(phi + angleOffset)).toFixed(1)}`);
          inner.unshift(`${(480 + rInner * Math.cos(phi + angleOffset)).toFixed(1)},${(232 + rInner * Math.sin(phi + angleOffset)).toFixed(1)}`);
        }
        return `M ${outer.join(' L ')} L ${inner.join(' L ')} Z`;
      };
      return (
        <svg {...commonProps}>
          <defs>
            <linearGradient id="sp-cu" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#eab308" />
              <stop offset="50%" stopColor="#c26b2a" />
              <stop offset="100%" stopColor="#92400e" />
            </linearGradient>
          </defs>
          <rect width="640" height="480" fill="var(--c-sunk, #f4f1ea)" />
          <line x1="320" y1="28" x2="320" y2="452" stroke="var(--c-rule, rgba(0,0,0,0.12))" strokeDasharray="4 4" />

          {/* Left: Archimedean Spiral */}
          <text x="160" y="40" textAnchor="middle" fill="var(--c-ink, #1c1917)" fontSize="13" fontWeight="700">
            阿基米德双臂螺旋（等距等宽 r = aφ）
          </text>
          <circle cx="160" cy="232" r="114" fill="var(--c-paper, #fff)" stroke="#475569" strokeWidth="3.5" />
          <circle cx="160" cy="232" r="106" fill="none" stroke="var(--c-rule, rgba(0,0,0,0.15))" strokeDasharray="3 3" />
          <path d={archArm1.join(' ')} fill="none" stroke="url(#sp-cu)" strokeWidth="6.2" strokeLinecap="round" />
          <path d={archArm2.join(' ')} fill="none" stroke="#0f766e" strokeWidth="6.2" strokeLinecap="round" />
          <circle cx="160" cy="232" r="7" fill="var(--c-paper, #fff)" stroke="#b45309" strokeWidth="2" />
          <circle cx="157" cy="232" r="2.2" fill="#b45309" />
          <circle cx="163" cy="232" r="2.2" fill="#0f766e" />
          <text x="160" y="372" textAnchor="middle" fill="var(--c-ink, #1c1917)" fontSize="10.5" fontWeight="700">
            带隙比 = 1:1 自互补 · Z₀ ≈ η₀/2 = 188.5 Ω
          </text>
          <text x="160" y="394" textAnchor="middle" fill="var(--c-ink2, #57534e)" fontSize="10">
            线宽恒定、绕匝紧密 · 低频小型化与宽带相位中心稳定
          </text>
          <text x="160" y="438" textAnchor="middle" fill="var(--c-ink2, #57534e)" fontSize="11">
            中心同轴宽带巴伦 180° 反相馈电（±臂双色示意）
          </text>

          {/* Right: Equiangular / Logarithmic Spiral */}
          <text x="480" y="40" textAnchor="middle" fill="var(--c-ink, #1c1917)" fontSize="13" fontWeight="700">
            等角（对数）自互补螺旋（r = r₀eᵃᵠ）
          </text>
          <circle cx="480" cy="232" r="114" fill="var(--c-paper, #fff)" stroke="#475569" strokeWidth="3.5" />
          <path d={buildEquiArm(0)} fill="url(#sp-cu)" fillOpacity="0.92" stroke="#78350f" strokeWidth="1" />
          <path d={buildEquiArm(Math.PI)} fill="#0f766e" fillOpacity="0.86" stroke="#115e59" strokeWidth="1" />
          <circle cx="480" cy="232" r="6" fill="var(--c-paper, #fff)" stroke="#b45309" strokeWidth="1.8" />
          <text x="480" y="372" textAnchor="middle" fill="var(--c-ink, #1c1917)" fontSize="10.5" fontWeight="700">
            严格满足拉姆齐纯角度原理（金属 = 槽口 90°）
          </text>
          <text x="480" y="394" textAnchor="middle" fill="var(--c-ink2, #57534e)" fontSize="10">
            臂宽随半径指数同步放大 · 几何缩放仅等价于旋转
          </text>
          <text x="480" y="438" textAnchor="middle" fill="var(--c-ink2, #57534e)" fontSize="11">
            背腔加载吸波材料实现单向 10:1–20:1 超宽带圆极化
          </text>
        </svg>
      );
    }

    case 'planar-spiral-scene':
      return (
        <svg {...commonProps}>
          <rect width="640" height="480" fill="var(--c-sunk, #f4f1ea)" />
          <line x1="320" y1="28" x2="320" y2="452" stroke="var(--c-rule, rgba(0,0,0,0.12))" strokeDasharray="4 4" />

          {/* Left: Sliding C = 1λ Active Circular Radiation Ring */}
          <text x="160" y="40" textAnchor="middle" fill="var(--c-ink, #1c1917)" fontSize="13" fontWeight="700">
            物理机理：随频率内外滑动的 C = 1λ 辐射环
          </text>
          <circle cx="160" cy="226" r="108" fill="var(--c-paper, #fff)" stroke="var(--c-rule2, #a8a29e)" strokeWidth="1.5" />
          {/* Low frequency outer active ring */}
          <circle cx="160" cy="226" r="90" fill="none" stroke="#6366f1" strokeWidth="14" strokeOpacity="0.22" />
          <circle cx="160" cy="226" r="90" fill="none" stroke="#6366f1" strokeWidth="1.8" strokeDasharray="6 3" />
          {/* Mid frequency middle active ring */}
          <circle cx="160" cy="226" r="58" fill="none" stroke="var(--c-phase, #0f766e)" strokeWidth="12" strokeOpacity="0.22" />
          <circle cx="160" cy="226" r="58" fill="none" stroke="var(--c-phase, #0f766e)" strokeWidth="1.8" strokeDasharray="5 3" />
          {/* High frequency inner active ring */}
          <circle cx="160" cy="226" r="28" fill="none" stroke="var(--c-beam, #c2410c)" strokeWidth="10" strokeOpacity="0.26" />
          <circle cx="160" cy="226" r="28" fill="none" stroke="var(--c-beam, #c2410c)" strokeWidth="1.8" />
          <circle cx="160" cy="226" r="5" fill="#b45309" />
          {/* Labels */}
          <text x="160" y="192" textAnchor="middle" fill="var(--c-beam, #c2410c)" fontSize="9.5" fontWeight="700">高频内环 f_H</text>
          <text x="160" y="156" textAnchor="middle" fill="var(--c-phase, #0f766e)" fontSize="9.5" fontWeight="700">中频环 f_M</text>
          <text x="160" y="122" textAnchor="middle" fill="#6366f1" fontSize="9.5" fontWeight="700">低频外环 f_L (C ≈ λ_L)</text>
          <text x="160" y="366" textAnchor="middle" fill="var(--c-ink, #1c1917)" fontSize="10.5" fontWeight="700">
            周长 C = 2πr = 1λ 处两臂电流恰好同相辐射
          </text>
          <text x="160" y="390" textAnchor="middle" fill="var(--c-ink2, #57534e)" fontSize="10">
            能量在活动环处辐射殆尽，外圈截断几乎无反射
          </text>
          <text x="160" y="438" textAnchor="middle" fill="var(--c-ink2, #57534e)" fontSize="11">
            天然宽带纯圆极化 · 全频段无需切换天线或调谐开关
          </text>

          {/* Right: Airborne EW / ESM Radar Warning & UWB Direction Finding */}
          <text x="480" y="40" textAnchor="middle" fill="var(--c-ink, #1c1917)" fontSize="13" fontWeight="700">
            典型应用：机载电子侦察（2–18 GHz）与宽带测向
          </text>
          {/* Top card: Airborne RWR / ESM Spiral Array */}
          <rect x="346" y="70" width="268" height="156" rx="6" fill="var(--c-paper, #fff)" stroke="var(--c-rule, rgba(0,0,0,0.14))" />
          <text x="480" y="92" textAnchor="middle" fill="var(--c-ink, #1c1917)" fontSize="11" fontWeight="700">机载雷达告警（RWR）四象限圆极化螺旋阵</text>
          {/* Aircraft top-down outline */}
          <g transform="translate(480, 152)">
            <polygon points="0,-46 10,-12 68,14 68,24 10,12 6,38 22,48 22,54 0,46 -22,54 -22,48 -6,38 -10,12 -68,24 -68,14 -10,-12" fill="var(--c-panel, #e7e2d7)" stroke="var(--c-ink, #1c1917)" strokeWidth="1.5" />
            {/* 4 Quadrant Spiral Domes */}
            {[
              { x: -24, y: -12 },
              { x: 24, y: -12 },
              { x: -18, y: 36 },
              { x: 18, y: 36 },
            ].map((p, idx) => (
              <circle key={idx} cx={p.x} cy={p.y} r="6.5" fill="var(--c-beam, #c2410c)" stroke="#fff" strokeWidth="1.2" />
            ))}
          </g>
          <text x="480" y="214" textAnchor="middle" fill="var(--c-beam, #c2410c)" fontSize="9.5" fontWeight="600">
            单只覆盖 2–18 GHz · 任意极化来波均无极化盲区
          </text>

          {/* Bottom card: UWB Multi-Band GNSS & Interferometer */}
          <rect x="346" y="246" width="268" height="156" rx="6" fill="var(--c-paper, #fff)" stroke="var(--c-rule, rgba(0,0,0,0.14))" />
          <text x="480" y="268" textAnchor="middle" fill="var(--c-ink, #1c1917)" fontSize="11" fontWeight="700">超宽带干涉仪测向与多频 GNSS 基准站</text>
          <g transform="translate(480, 336)">
            {[-72, -24, 24, 72].map((dx, i) => (
              <g key={i} transform={`translate(${dx}, 0)`}>
                <circle cx="0" cy="0" r="18" fill="var(--c-sunk, #f4f1ea)" stroke="var(--c-phase, #0f766e)" strokeWidth="2" />
                <circle cx="0" cy="0" r="11" fill="none" stroke="#b45309" strokeWidth="1.6" strokeDasharray="4 2" />
                <circle cx="0" cy="0" r="4" fill="#b45309" />
              </g>
            ))}
            <line x1="-96" y1="28" x2="96" y2="28" stroke="#475569" strokeWidth="3" />
            <text x="0" y="46" textAnchor="middle" fill="var(--c-ink2, #57534e)" fontSize="9.5">
              比幅 / 比相宽带测向基线（兼顾宽波束与高精度相位中心）
            </text>
          </g>
          <text x="480" y="438" textAnchor="middle" fill="var(--c-ink2, #57534e)" fontSize="11">
            电子对抗、频谱监测与深空测控中不可替代的非频变宽带基元
          </text>
        </svg>
      );

    case 'reflectarray-scene':
      return (
        <svg {...commonProps}>
          <rect width="640" height="480" fill="var(--c-sunk, #f4f1ea)" />
          <line x1="320" y1="28" x2="320" y2="452" stroke="var(--c-rule, rgba(0,0,0,0.12))" strokeDasharray="4 4" />

          {/* Left: Planar Reflectarray (Spatial Feed + Reflective Phase Compensation) */}
          <text x="160" y="40" textAnchor="middle" fill="var(--c-ink, #1c1917)" fontSize="13" fontWeight="700">
            反射阵（Reflectarray）：平面变尺寸反射聚焦
          </text>
          {/* Flat Reflectarray PCB Vertical on left */}
          <rect x="64" y="88" width="12" height="270" rx="2" fill="#475569" />
          {/* Variable-size gold patch elements along flat surface */}
          {[
            { y: 108, h: 12 },
            { y: 140, h: 18 },
            { y: 176, h: 24 },
            { y: 218, h: 28 },
            { y: 262, h: 24 },
            { y: 300, h: 18 },
            { y: 332, h: 12 },
          ].map((el) => (
            <rect key={el.y} x="76" y={el.y - el.h / 2} width="7" height={el.h} rx="1" fill="#d97706" stroke="#78350f" strokeWidth="0.9" />
          ))}
          {/* Offset Feed Horn */}
          <polygon points="184,316 210,302 204,332" fill="#d97706" stroke="#78350f" strokeWidth="1.2" />
          <text x="202" y="350" textAnchor="middle" fill="#b45309" fontSize="10" fontWeight="700">偏置空间馈源</text>
          {/* Incident spherical rays from horn */}
          <g stroke="var(--c-beam, #c2410c)" strokeWidth="1.4" strokeDasharray="4 3">
            <line x1="184" y1="316" x2="83" y2="112" />
            <line x1="184" y1="316" x2="83" y2="180" />
            <line x1="184" y1="316" x2="83" y2="256" />
          </g>
          {/* Collimated parallel reflected rays */}
          <g stroke="var(--c-phase, #0f766e)" strokeWidth="2">
            <line x1="83" y1="112" x2="282" y2="112" />
            <line x1="83" y1="180" x2="282" y2="180" />
            <line x1="83" y1="256" x2="282" y2="256" />
          </g>
          <g fill="var(--c-phase, #0f766e)">
            <polygon points="288,112 278,107 278,117" />
            <polygon points="288,180 278,175 278,185" />
            <polygon points="288,256 278,251 278,261" />
          </g>
          <text x="184" y="148" textAnchor="middle" fill="var(--c-phase, #0f766e)" fontSize="10" fontWeight="700">反射准直平面波</text>
          <text x="160" y="388" textAnchor="middle" fill="var(--c-ink, #1c1917)" fontSize="10" fontFamily="monospace">
            Φₘₙ = k₀(Rₘₙ − r⃗ₘₙ·û₀) · 单层易折叠展板
          </text>
          <text x="160" y="438" textAnchor="middle" fill="var(--c-ink2, #57534e)" fontSize="11">
            代表案例：NASA MarCO 火星立方星可折叠高增益反射阵
          </text>

          {/* Right: Planar Transmitarray (Zero-Blockage Multi-Layer Lens) */}
          <text x="480" y="40" textAnchor="middle" fill="var(--c-ink, #1c1917)" fontSize="13" fontWeight="700">
            透射阵（Transmitarray）：多层移相超透镜零遮挡
          </text>
          {/* Rear Feed Horn on left of right panel */}
          <polygon points="368,224 344,210 344,238" fill="#d97706" stroke="#78350f" strokeWidth="1.2" />
          <text x="364" y="264" textAnchor="middle" fill="#b45309" fontSize="10" fontWeight="700">背置馈源</text>
          {/* Multi-Layer Transmitarray PCB Stack (3 coupled metallic layers) */}
          <g transform="translate(454, 88)">
            <rect x="0" y="0" width="6" height="270" rx="1" fill="#d97706" />
            <rect x="11" y="0" width="6" height="270" rx="1" fill="#0f766e" />
            <rect x="22" y="0" width="6" height="270" rx="1" fill="#d97706" />
            <text x="14" y="290" textAnchor="middle" fill="var(--c-ink, #1c1917)" fontSize="9.5" fontWeight="700">3–4 层移相单元</text>
          </g>
          {/* Incident diverging spherical rays */}
          <g stroke="var(--c-beam, #c2410c)" strokeWidth="1.5" strokeDasharray="4 3">
            <line x1="368" y1="224" x2="454" y2="122" />
            <line x1="368" y1="224" x2="454" y2="224" />
            <line x1="368" y1="224" x2="454" y2="326" />
          </g>
          {/* Transmitted collimated parallel rays (Zero blockage!) */}
          <g stroke="var(--c-phase, #0f766e)" strokeWidth="2.1">
            <line x1="482" y1="122" x2="604" y2="122" />
            <line x1="482" y1="224" x2="604" y2="224" />
            <line x1="482" y1="326" x2="604" y2="326" />
          </g>
          <g fill="var(--c-phase, #0f766e)">
            <polygon points="610,122 600,117 600,127" />
            <polygon points="610,224 600,219 600,229" />
            <polygon points="610,326 600,321 600,331" />
          </g>
          <rect x="502" y="156" width="106" height="38" rx="4" fill="var(--c-paper, #fff)" stroke="var(--c-phase, #0f766e)" strokeWidth="1.2" />
          <text x="555" y="172" textAnchor="middle" fill="var(--c-phase, #0f766e)" fontSize="10" fontWeight="700">100% 零遮挡</text>
          <text x="555" y="186" textAnchor="middle" fill="var(--c-ink2, #57534e)" fontSize="9">透射率 |S₂₁| → 1</text>
          <text x="480" y="438" textAnchor="middle" fill="var(--c-ink2, #57534e)" fontSize="11">
            馈源位于口径背面 · 广泛用于 Ka/E 波段回传与超薄透镜雷达
          </text>
        </svg>
      );

    case 'ris-scene':
      return (
        <svg {...commonProps}>
          <rect width="640" height="480" fill="var(--c-sunk, #f4f1ea)" />
          <line x1="316" y1="28" x2="316" y2="452" stroke="var(--c-rule, rgba(0,0,0,0.12))" strokeDasharray="4 4" />

          {/* Left: Echodyne / Kymeta Varactor-Loaded Waveguide-Fed Dynamic Metasurface (DMA/MSA) */}
          <text x="158" y="40" textAnchor="middle" fill="var(--c-ink, #1c1917)" fontSize="13" fontWeight="700">
            机理：波导馈电变容超表面全息漏波电扫（MSA）
          </text>
          {/* Planar Waveguide Feed Cavity Cross-Section */}
          <rect x="38" y="274" width="240" height="36" rx="4" fill="#334155" stroke="var(--c-ink, #1c1917)" strokeWidth="1.6" />
          {/* Guided reference wave inside planar waveguide */}
          <path d="M 48 292 Q 66 280 84 292 T 120 292 T 156 292 T 192 292 T 228 292 T 264 292" fill="none" stroke="#38bdf8" strokeWidth="2" />
          <text x="158" y="306" textAnchor="middle" fill="#e2e8f0" fontSize="9" fontFamily="monospace">
            单端口 SMA 馈入平面波导参考波 e^(−jβ_g x) →
          </text>
          {/* Top Gold Plate with Sub-Wavelength cELC Slots + Varactor Diodes */}
          {[62, 100, 138, 176, 214, 252].map((cx, i) => {
            const volts = ['2.1V', '4.8V', '8.2V', '1.5V', '5.6V', '9.4V'][i];
            const active = i === 1 || i === 2 || i === 4;
            return (
              <g key={cx}>
                {/* Gold aperture segment & cELC slot */}
                <rect x={cx - 14} y="264" width="28" height="10" rx="1" fill="#eab308" stroke="#713f12" strokeWidth="1" />
                {/* Varactor diode bridging slot gap */}
                <rect x={cx - 4} y="261" width="8" height="8" rx="1" fill={active ? '#0f766e' : '#1e293b'} stroke="#fff" strokeWidth="0.6" />
                {/* Continuous analog bias voltage label */}
                <text x={cx} y="328" textAnchor="middle" fill="var(--c-phase, #0f766e)" fontSize="9" fontWeight="700" fontFamily="monospace">
                  {volts}
                </text>
                {/* Radiated wavelet */}
                {active && (
                  <path
                    d={`M ${cx} 258 L ${cx + 32} 148`}
                    stroke="var(--c-beam, #c2410c)"
                    strokeWidth="1.5"
                    strokeDasharray="4 3"
                    opacity="0.7"
                  />
                )}
              </g>
            );
          })}
          {/* Steered Holographic Main Beam */}
          <path d="M 158 260 L 184 96 L 266 124 Z" fill="var(--c-beam, #c2410c)" fillOpacity="0.22" stroke="var(--c-beam, #c2410c)" strokeWidth="2" />
          <text x="206" y="82" textAnchor="middle" fill="var(--c-beam, #c2410c)" fontSize="10.5" fontWeight="700">
            全息连续电扫波束 θ(V<tspan dy="2.5" fontSize="7.5">bias</tspan><tspan dy="-2.5">)</tspan>
          </text>
          <text x="86" y="176" textAnchor="middle" fill="var(--c-ink, #1c1917)" fontSize="10" fontWeight="700">
            变容二极管 C<tspan dy="2.5" fontSize="7.5">j</tspan><tspan dy="-2.5">(V)</tspan>
          </text>
          <text x="86" y="192" textAnchor="middle" fill="var(--c-ink2, #57534e)" fontSize="9.5">
            连续调谐 cELC 谐振相位
          </text>
          {/* Analog Bias Controller */}
          <rect x="64" y="346" width="188" height="44" rx="5" fill="var(--c-paper, #fff)" stroke="var(--c-phase, #0f766e)" strokeWidth="1.4" />
          <text x="158" y="366" textAnchor="middle" fill="var(--c-ink, #1c1917)" fontSize="10.5" fontWeight="700">
            零 T/R 移相器 · 毫瓦级连续偏压矩阵
          </text>
          <text x="158" y="382" textAnchor="middle" fill="var(--c-ink2, #57534e)" fontSize="9.5">
            消除 1-bit PIN 量化栅瓣（−3.92 dB 损耗）
          </text>
          <text x="158" y="438" textAnchor="middle" fill="var(--c-ink2, #57534e)" fontSize="11">
            Echodyne MESA / Kymeta 下一代变容超表面核心架构
          </text>

          {/* Right: Dual Applications — Satcom / Counter-UAS Radar & 6G RIS NLOS */}
          <text x="478" y="40" textAnchor="middle" fill="var(--c-ink, #1c1917)" fontSize="13" fontWeight="700">
            前沿应用：平板星地通信、反无人机雷达与 6G RIS
          </text>

          {/* Top card: Kymeta Satcom & Echodyne MESA Radar */}
          <rect x="342" y="66" width="272" height="162" rx="6" fill="var(--c-paper, #fff)" stroke="var(--c-rule, rgba(0,0,0,0.14))" />
          <text x="478" y="88" textAnchor="middle" fill="var(--c-ink, #1c1917)" fontSize="11" fontWeight="700">
            ① 超薄动态超表面（Kymeta 动中通 / Echodyne 雷达）
          </text>
          {/* Satellite & Drone icons */}
          <circle cx="566" cy="122" r="9" fill="#2563eb" fillOpacity="0.2" stroke="#2563eb" strokeWidth="1.5" />
          <text x="566" y="106" textAnchor="middle" fill="#2563eb" fontSize="9.5" fontWeight="700">LEO 卫星 / 无人机</text>
          {/* Flat MSA roof terminal */}
          <rect x="372" y="182" width="84" height="14" rx="2" fill="#d97706" stroke="#78350f" strokeWidth="1.2" />
          <path d="M 414 182 L 546 116 L 560 134 Z" fill="var(--c-beam, #c2410c)" fillOpacity="0.2" stroke="var(--c-beam, #c2410c)" strokeWidth="1.6" />
          <text x="478" y="212" textAnchor="middle" fill="var(--c-ink2, #57534e)" fontSize="9.5">
            无机械转动 · 成本/重量较 AESA 降低一个量级
          </text>

          {/* Bottom card: 6G Urban Street-Corner RIS NLOS */}
          <rect x="342" y="246" width="272" height="158" rx="6" fill="var(--c-paper, #fff)" stroke="var(--c-rule, rgba(0,0,0,0.14))" />
          <text x="478" y="268" textAnchor="middle" fill="var(--c-ink, #1c1917)" fontSize="11" fontWeight="700">
            ② 无源立面变容 RIS · 6G 毫米波拐角 NLOS 补盲
          </text>
          <rect x="364" y="320" width="76" height="68" rx="3" fill="#64748b" fillOpacity="0.26" stroke="var(--c-ink, #1c1917)" strokeWidth="1.4" />
          <text x="402" y="358" textAnchor="middle" fill="var(--c-ink, #1c1917)" fontSize="9.5" fontWeight="700">拐角遮挡</text>
          <rect x="370" y="284" width="20" height="18" rx="2" fill="#0f766e" />
          <text x="424" y="296" fill="#0f766e" fontSize="9.5" fontWeight="700">28 GHz gNB</text>
          {/* Facade RIS */}
          <rect x="572" y="286" width="12" height="44" rx="2" fill="#065f46" stroke="#eab308" strokeWidth="1.8" />
          <text x="576" y="280" textAnchor="middle" fill="#065f46" fontSize="9" fontWeight="700">立面 RIS</text>
          <line x1="392" y1="292" x2="570" y2="304" stroke="var(--c-beam, #c2410c)" strokeWidth="1.8" />
          <line x1="570" y1="312" x2="500" y2="374" stroke="var(--c-phase, #0f766e)" strokeWidth="2" />
          <circle cx="496" cy="378" r="7" fill="var(--c-phase, #0f766e)" />
          <text x="536" y="382" fill="var(--c-ink, #1c1917)" fontSize="9.5" fontWeight="700">盲区 UE</text>

          <text x="478" y="438" textAnchor="middle" fill="var(--c-ink2, #57534e)" fontSize="11">
            从低成本软件定义电扫口径到 6G 可编程无线传播环境
          </text>
        </svg>
      );

    case 'prop-los-scene':
      return (
        <svg {...commonProps}>
          <rect width="640" height="480" fill="var(--c-sunk, #f4f1ea)" />
          <line x1="320" y1="28" x2="320" y2="452" stroke="var(--c-rule, rgba(0,0,0,0.12))" strokeDasharray="4 4" />

          {/* Left: First Fresnel Zone 0.6 r1 Clearance & Two-Ray Reflection */}
          <text x="160" y="40" textAnchor="middle" fill="var(--c-ink, #1c1917)" fontSize="13" fontWeight="700">
            视距传播：第一菲涅耳椭球与 0.6 r₁ 余隙
          </text>
          {/* Curved Earth / Valley */}
          <path d="M 24 358 Q 160 326 296 358 L 296 410 L 24 410 Z" fill="var(--c-panel, #e7e2d7)" />
          {/* Hill obstacle */}
          <path d="M 118 340 Q 160 278 202 340 Z" fill="#94a3b8" fillOpacity="0.45" stroke="var(--c-ink2, #57534e)" strokeWidth="1.4" />
          <text x="160" y="330" textAnchor="middle" fill="var(--c-ink2, #57534e)" fontSize="9.5">山丘障碍</text>
          {/* Left & Right Towers */}
          <line x1="54" y1="350" x2="54" y2="178" stroke="var(--c-ink, #1c1917)" strokeWidth="3.5" />
          <circle cx="54" cy="182" r="5" fill="var(--c-beam, #c2410c)" />
          <text x="54" y="164" textAnchor="middle" fill="var(--c-ink, #1c1917)" fontSize="10" fontWeight="700">发射塔 h<tspan dy="2.5" fontSize="7.5">t</tspan></text>
          <line x1="266" y1="350" x2="266" y2="178" stroke="var(--c-ink, #1c1917)" strokeWidth="3.5" />
          <circle cx="266" cy="182" r="5" fill="var(--c-phase, #0f766e)" />
          <text x="266" y="164" textAnchor="middle" fill="var(--c-ink, #1c1917)" fontSize="10" fontWeight="700">接收塔 h<tspan dy="2.5" fontSize="7.5">r</tspan></text>
          {/* Fresnel Ellipsoid */}
          <ellipse cx="160" cy="182" rx="106" ry="44" fill="var(--c-phase, #0f766e)" fillOpacity="0.14" stroke="var(--c-phase, #0f766e)" strokeWidth="1.8" strokeDasharray="5 3" />
          {/* Direct LOS Ray */}
          <line x1="54" y1="182" x2="266" y2="182" stroke="var(--c-beam, #c2410c)" strokeWidth="2.4" />
          {/* Clearance Arrow */}
          <line x1="160" y1="182" x2="160" y2="278" stroke="var(--c-ink, #1c1917)" strokeWidth="1.4" />
          <text x="168" y="256" fill="var(--c-phase, #0f766e)" fontSize="10" fontWeight="700">余隙 h ≥ 0.6 r₁</text>
          {/* Ground Two-Ray Reflection */}
          <polyline points="54,186 160,348 266,186" fill="none" stroke="#d97706" strokeWidth="1.5" strokeDasharray="4 3" />
          <text x="160" y="378" textAnchor="middle" fill="#b45309" fontSize="9.5" fontWeight="600">地面反射径（掠射时 Γ → −1）</text>
          <text x="160" y="438" textAnchor="middle" fill="var(--c-ink2, #57534e)" fontSize="11">
            d<tspan dy="2.5" fontSize="8">LOS</tspan><tspan dy="-2.5"> ≈ 4.12(√h</tspan><tspan dy="2.5" fontSize="8">t</tspan><tspan dy="-2.5"> + √h</tspan><tspan dy="2.5" fontSize="8">r</tspan><tspan dy="-2.5">) km（k</tspan><tspan dy="2.5" fontSize="8">e</tspan><tspan dy="-2.5"> = 4/3 等效地球）</tspan>
          </text>

          {/* Right: HSR Luneburg Lens Graded-Index Focusing */}
          <text x="480" y="40" textAnchor="middle" fill="var(--c-ink, #1c1917)" fontSize="13" fontWeight="700">
            高铁 5G 龙伯透镜：球形渐变折射率多波束
          </text>
          {/* Graded-Index Concentric Sphere */}
          <g transform="translate(480, 178)">
            <circle cx="0" cy="0" r="66" fill="#0ea5e9" fillOpacity="0.1" stroke="#0284c7" strokeWidth="2" />
            <circle cx="0" cy="0" r="46" fill="#0ea5e9" fillOpacity="0.15" stroke="#0284c7" strokeWidth="1.2" strokeDasharray="3 3" />
            <circle cx="0" cy="0" r="24" fill="#0ea5e9" fillOpacity="0.25" stroke="#0284c7" strokeWidth="1.2" />
            <text x="0" y="4" textAnchor="middle" fill="#0369a1" fontSize="9.5" fontWeight="700">n(0)=√2</text>
            <text x="0" y="-74" textAnchor="middle" fill="var(--c-ink2, #57534e)" fontSize="9.5" fontFamily="monospace">n(r) = √(2 − r²/R²)</text>
            {/* Left & Right Feed Elements on Surface */}
            <circle cx="-66" cy="0" r="6" fill="var(--c-beam, #c2410c)" />
            <circle cx="66" cy="0" r="6" fill="var(--c-phase, #0f766e)" />
            {/* Refracted Collimated Narrow Pencil Beams */}
            <path d="M -60 -8 Q 0 -30 66 -22 L 138 -22" fill="none" stroke="var(--c-beam, #c2410c)" strokeWidth="2" />
            <path d="M -60 8 Q 0 30 66 22 L 138 22" fill="none" stroke="var(--c-beam, #c2410c)" strokeWidth="2" />
            <path d="M 60 -8 Q 0 -30 -66 -22 L -138 -22" fill="none" stroke="var(--c-phase, #0f766e)" strokeWidth="1.8" strokeDasharray="5 3" />
            <path d="M 60 8 Q 0 30 -66 22 L -138 22" fill="none" stroke="var(--c-phase, #0f766e)" strokeWidth="1.8" strokeDasharray="5 3" />
          </g>
          {/* Viaduct & Bullet Train below */}
          <rect x="344" y="328" width="272" height="14" rx="2" fill="#94a3b8" />
          <path d="M 412 328 L 428 310 L 542 310 L 558 328 Z" fill="var(--c-paper, #fff)" stroke="var(--c-ink, #1c1917)" strokeWidth="1.8" />
          <text x="485" y="323" textAnchor="middle" fill="var(--c-ink, #1c1917)" fontSize="9.5" fontWeight="700">高速动车组（350 km/h）</text>
          <text x="480" y="376" textAnchor="middle" fill="#0369a1" fontSize="10.5" fontWeight="700">
            双向高增益窄笔形波束紧贴铁路走廊 · 穿透车厢金属窗衰减
          </text>
          <text x="480" y="438" textAnchor="middle" fill="var(--c-ink2, #57534e)" fontSize="11">
            单球同时服务多频多波束 · 大幅减少高铁沿线建站密度
          </text>
        </svg>
      );

    case 'prop-ground-wave-scene':
      return (
        <svg {...commonProps}>
          <rect width="640" height="480" fill="var(--c-sunk, #f4f1ea)" />
          <line x1="320" y1="28" x2="320" y2="452" stroke="var(--c-rule, rgba(0,0,0,0.12))" strokeDasharray="4 4" />

          {/* Left: Vertical vs Horizontal Polarization Boundary on Conductive Sea */}
          <text x="160" y="40" textAnchor="middle" fill="var(--c-ink, #1c1917)" fontSize="13" fontWeight="700">
            极化生死线：垂直极化贴行 vs 水平极化短路
          </text>
          {/* Top Box: Vertical Polarization (Works!) */}
          <rect x="28" y="64" width="264" height="156" rx="6" fill="var(--c-paper, #fff)" stroke="var(--c-phase, #0f766e)" strokeWidth="1.5" />
          <text x="160" y="86" textAnchor="middle" fill="var(--c-phase, #0f766e)" fontSize="11" fontWeight="700">
            ✓ 垂直极化（E ⊥ 海面 · 海岸单极子/广播塔）
          </text>
          {/* Sea surface */}
          <rect x="38" y="176" width="244" height="28" rx="2" fill="#0284c7" fillOpacity="0.18" />
          <text x="160" y="195" textAnchor="middle" fill="#0369a1" fontSize="9.5" fontWeight="600">高电导率海水 σ ≈ 4–5 S/m</text>
          {/* Tilted Vertical E-field Wavefronts */}
          {[76, 122, 168, 214, 254].map((x) => (
            <g key={x}>
              <line x1={x} y1="176" x2={x + 12} y2="112" stroke="var(--c-phase, #0f766e)" strokeWidth="2.2" />
              <polygon points={`${x + 12},108 ${x + 7},118 ${x + 16},117`} fill="var(--c-phase, #0f766e)" />
            </g>
          ))}
          <text x="160" y="102" textAnchor="middle" fill="var(--c-ink2, #57534e)" fontSize="9.5">
            波前微微前倾 · 持续沿曲面绕射 200–400 km
          </text>

          {/* Bottom Box: Horizontal Polarization (Shorted!) */}
          <rect x="28" y="238" width="264" height="156" rx="6" fill="var(--c-paper, #fff)" stroke="var(--c-beam, #c2410c)" strokeWidth="1.4" />
          <text x="160" y="260" textAnchor="middle" fill="var(--c-beam, #c2410c)" fontSize="11" fontWeight="700">
            ✕ 水平极化（E ∥ 导电地面 · 迅速被短路吞噬）
          </text>
          <rect x="38" y="346" width="244" height="28" rx="2" fill="#0284c7" fillOpacity="0.18" />
          {/* Horizontal E-field rapidly decaying */}
          <line x1="62" y1="308" x2="108" y2="308" stroke="var(--c-beam, #c2410c)" strokeWidth="3" />
          <line x1="126" y1="308" x2="162" y2="308" stroke="var(--c-beam, #c2410c)" strokeWidth="1.8" opacity="0.55" />
          <line x1="178" y1="308" x2="204" y2="308" stroke="var(--c-beam, #c2410c)" strokeWidth="1" opacity="0.25" />
          <text x="160" y="294" textAnchor="middle" fill="var(--c-beam, #c2410c)" fontSize="9.5">
            切向边界条件 E<tspan dy="2.5" fontSize="7.5">t</tspan><tspan dy="-2.5"> = 0 → 感应反向电流抵消</tspan>
          </text>
          <text x="160" y="365" textAnchor="middle" fill="#b45309" fontSize="9.5">地表感应反相镜像电流（几公里内衰减殆尽）</text>
          <text x="160" y="438" textAnchor="middle" fill="var(--c-ink2, #57534e)" fontSize="10">
            结论：中长波广播与地波雷达均采用垂直极化天线
          </text>

          {/* Right: Medium/Long-Wave Guyed Mast vs Coastal HFSWR Array */}
          <text x="480" y="40" textAnchor="middle" fill="var(--c-ink, #1c1917)" fontSize="13" fontWeight="700">
            天线形态：中长波垂直拉线塔 &amp; 海岸 HFSWR 阵
          </text>
          {/* Curved Earth Arc */}
          <path d="M 336 334 Q 480 278 624 358 L 624 410 L 336 410 Z" fill="#0284c7" fillOpacity="0.14" stroke="#0369a1" strokeWidth="1.8" />
          {/* Left Coastal Vertical Monopole Mast + Guy Wires + Ground Mesh */}
          <line x1="382" y1="318" x2="382" y2="176" stroke="var(--c-ink, #1c1917)" strokeWidth="4" />
          <line x1="382" y1="212" x2="348" y2="324" stroke="var(--c-ink2, #78716c)" strokeWidth="1.1" strokeDasharray="3 2" />
          <line x1="382" y1="212" x2="416" y2="310" stroke="var(--c-ink2, #78716c)" strokeWidth="1.1" strokeDasharray="3 2" />
          <line x1="348" y1="324" x2="418" y2="310" stroke="#b45309" strokeWidth="2.5" />
          <text x="384" y="164" textAnchor="middle" fill="var(--c-ink, #1c1917)" fontSize="10" fontWeight="700">垂直单极子阵 / 拉线塔</text>
          <text x="382" y="346" textAnchor="middle" fill="#b45309" fontSize="9">底部铜线地网</text>
          {/* Straight Optical Horizon Tangent */}
          <line x1="382" y1="184" x2="612" y2="148" stroke="var(--c-ink2, #57534e)" strokeWidth="1.4" strokeDasharray="6 4" />
          <text x="536" y="142" textAnchor="middle" fill="var(--c-ink2, #57534e)" fontSize="9.5">光学视距切线（射向天空）</text>
          {/* Curved Surface Wave Hugging Ocean Bulge */}
          <path d="M 392 288 Q 486 248 580 318" fill="none" stroke="var(--c-phase, #0f766e)" strokeWidth="3" />
          <path d="M 392 268 Q 488 228 588 302" fill="none" stroke="var(--c-phase, #0f766e)" strokeWidth="1.6" strokeDasharray="5 3" />
          <text x="488" y="230" textAnchor="middle" fill="var(--c-phase, #0f766e)" fontSize="10.5" fontWeight="700">高频地表面波贴海弯曲</text>
          {/* Over-the-Horizon Ship */}
          <polygon points="564,324 606,324 598,336 572,336" fill="var(--c-beam, #c2410c)" />
          <rect x="576" y="314" width="16" height="10" fill="var(--c-paper, #fff)" stroke="var(--c-beam, #c2410c)" />
          <text x="582" y="354" textAnchor="middle" fill="var(--c-beam, #c2410c)" fontSize="9.5" fontWeight="700">地平线外货轮</text>
          <text x="480" y="438" textAnchor="middle" fill="var(--c-ink2, #57534e)" fontSize="10">
            全天候穿透地球弧度盲区 · 覆盖 200 海里舰船与低空目标
          </text>
        </svg>
      );

    case 'prop-troposcatter-scene':
      return (
        <svg {...commonProps}>
          <rect width="640" height="480" fill="var(--c-sunk, #f4f1ea)" />
          <text x="320" y="36" textAnchor="middle" fill="var(--c-ink, #1c1917)" fontSize="13.5" fontWeight="700">
            C 波段（4.4–5.0 GHz）对流层散射通信：公共散射体几何与双分集抗衰落
          </text>

          {/* Curved Earth & Mountain Range Blocking LOS */}
          <path d="M 28 380 Q 320 318 612 380 L 612 424 L 28 424 Z" fill="var(--c-panel, #e7e2d7)" stroke="var(--c-ink2, #78716c)" strokeWidth="1.4" />
          <polygon points="228,348 292,248 338,274 374,232 430,352" fill="#64748b" fillOpacity="0.45" stroke="var(--c-ink, #1c1917)" strokeWidth="1.6" />
          <text x="330" y="330" textAnchor="middle" fill="var(--c-ink, #1c1917)" fontSize="10.5" fontWeight="700">高山与地球曲率完全阻断视距（100–300 km）</text>

          {/* Left Dual-Diversity Parabolic Dishes */}
          <g transform="translate(88, 344)">
            <path d="M -14 -28 Q 2 -12 -14 4" fill="none" stroke="var(--c-ink, #1c1917)" strokeWidth="4" />
            <line x1="-14" y1="4" x2="-14" y2="24" stroke="#475569" strokeWidth="3" />
            <path d="M 8 -24 Q 24 -8 8 8" fill="none" stroke="var(--c-ink, #1c1917)" strokeWidth="4" />
            <line x1="8" y1="8" x2="8" y2="28" stroke="#475569" strokeWidth="3" />
            <text x="-4" y="44" textAnchor="middle" fill="var(--c-beam, #c2410c)" fontSize="10" fontWeight="700">发射站：双抛物面</text>
            <text x="-4" y="57" textAnchor="middle" fill="var(--c-ink2, #57534e)" fontSize="9">高功放 (100W–2kW)</text>
          </g>

          {/* Right Dual-Diversity Parabolic Dishes */}
          <g transform="translate(552, 344)">
            <path d="M 14 -28 Q -2 -12 14 4" fill="none" stroke="var(--c-ink, #1c1917)" strokeWidth="4" />
            <line x1="14" y1="4" x2="14" y2="24" stroke="#475569" strokeWidth="3" />
            <path d="M -8 -24 Q -24 -8 -8 8" fill="none" stroke="var(--c-ink, #1c1917)" strokeWidth="4" />
            <line x1="-8" y1="8" x2="-8" y2="28" stroke="#475569" strokeWidth="3" />
            <text x="4" y="44" textAnchor="middle" fill="var(--c-phase, #0f766e)" fontSize="10" fontWeight="700">接收站：双抛物面</text>
            <text x="4" y="57" textAnchor="middle" fill="var(--c-ink2, #57534e)" fontSize="9">空间+极化四重分集</text>
          </g>

          {/* Common Tropospheric Scattering Volume V */}
          <ellipse cx="320" cy="146" rx="76" ry="38" fill="#0ea5e9" fillOpacity="0.18" stroke="#0284c7" strokeWidth="2" strokeDasharray="5 3" />
          <text x="320" y="138" textAnchor="middle" fill="#0369a1" fontSize="11" fontWeight="700">对流层湍流公共散射体 V</text>
          <text x="320" y="156" textAnchor="middle" fill="var(--c-ink2, #57534e)" fontSize="9.5">高度 ~2–4 km · 折射率随机起伏 Δn</text>

          {/* Strong Narrow TX Beam In */}
          <polygon points="104,332 292,130 338,162" fill="var(--c-beam, #c2410c)" fillOpacity="0.24" stroke="var(--c-beam, #c2410c)" strokeWidth="1.6" />
          <text x="176" y="218" textAnchor="middle" fill="var(--c-beam, #c2410c)" fontSize="10" fontWeight="700" transform="rotate(-38 176 218)">
            低仰角强入射窄波束（1°–3°）
          </text>
          {/* Residual Straight Energy Escaping Upward */}
          <line x1="348" y1="130" x2="466" y2="62" stroke="var(--c-beam, #c2410c)" strokeWidth="1.6" strokeDasharray="6 4" opacity="0.6" />
          <text x="470" y="84" textAnchor="middle" fill="var(--c-ink2, #57534e)" fontSize="9.5">绝大部分能量直射逃逸</text>
          {/* Scattering Angle theta_s arc */}
          <path d="M 382 114 Q 396 146 382 184" fill="none" stroke="var(--c-ink, #1c1917)" strokeWidth="1.6" />
          <text x="412" y="154" fill="var(--c-ink, #1c1917)" fontSize="10.5" fontWeight="700" fontFamily="monospace">θ<tspan dy="2.5" fontSize="7.5">s</tspan></text>

          {/* Dimmer Forward-Scattered Cone Down to RX */}
          <polygon points="304,162 350,132 536,332" fill="var(--c-phase, #0f766e)" fillOpacity="0.16" stroke="var(--c-phase, #0f766e)" strokeWidth="1.6" strokeDasharray="4 3" />
          <text x="478" y="220" textAnchor="middle" fill="var(--c-phase, #0f766e)" fontSize="10" fontWeight="700" transform="rotate(38 478 220)">
            微量前向散射波（损耗 190–230 dB）
          </text>

          <text x="320" y="454" textAnchor="middle" fill="var(--c-ink2, #57534e)" fontSize="11">
            θ<tspan dy="2.5" fontSize="8">s</tspan><tspan dy="-2.5"> 越小散射截面越大 · 高增益抛物面（35–48 dBi）与四重分集是克服低效率与快衰落的关键</tspan>
          </text>
        </svg>
      );

    case 'prop-skywave-scene':
      return (
        <svg {...commonProps}>
          <rect width="640" height="480" fill="var(--c-sunk, #f4f1ea)" />
          <line x1="256" y1="28" x2="256" y2="452" stroke="var(--c-rule, rgba(0,0,0,0.12))" strokeDasharray="4 4" />

          {/* Left: HF Horizontal Guyed Antenna Height h -> Takeoff Angle Delta */}
          <text x="128" y="40" textAnchor="middle" fill="var(--c-ink, #1c1917)" fontSize="12.5" fontWeight="700">
            短波水平线阵：架高 h 控起飞仰角 Δ
          </text>
          {/* Ground line */}
          <rect x="20" y="346" width="216" height="48" fill="var(--c-panel, #e7e2d7)" />
          <line x1="20" y1="346" x2="236" y2="346" stroke="var(--c-ink, #1c1917)" strokeWidth="2" />
          {/* Two Guyed Steel Masts + Horizontal Wire Array */}
          <line x1="66" y1="346" x2="66" y2="176" stroke="var(--c-ink, #1c1917)" strokeWidth="3.2" />
          <line x1="176" y1="346" x2="176" y2="176" stroke="var(--c-ink, #1c1917)" strokeWidth="3.2" />
          {/* Guy Wires to Anchor Blocks */}
          <line x1="66" y1="192" x2="32" y2="346" stroke="var(--c-ink2, #78716c)" strokeWidth="1.2" strokeDasharray="3 2" />
          <line x1="176" y1="192" x2="210" y2="346" stroke="var(--c-ink2, #78716c)" strokeWidth="1.2" strokeDasharray="3 2" />
          {/* Horizontal Copper Wire Elements + Insulators */}
          <line x1="66" y1="196" x2="176" y2="196" stroke="#b45309" strokeWidth="3.5" />
          <line x1="66" y1="212" x2="176" y2="212" stroke="#b45309" strokeWidth="2.5" />
          <circle cx="74" cy="196" r="3.5" fill="#fff" stroke="#78350f" />
          <circle cx="168" cy="196" r="3.5" fill="#fff" stroke="#78350f" />
          {/* Height Bracket h */}
          <line x1="121" y1="212" x2="121" y2="270" stroke="var(--c-phase, #0f766e)" strokeWidth="1.6" strokeDasharray="4 3" />
          <line x1="121" y1="296" x2="121" y2="346" stroke="var(--c-phase, #0f766e)" strokeWidth="1.6" strokeDasharray="4 3" />
          <text x="121" y="287" textAnchor="middle" fill="var(--c-phase, #0f766e)" fontSize="9.5" fontWeight="700">架高 h ≈ 0.5–1λ</text>
          <text x="121" y="168" textAnchor="middle" fill="#b45309" fontSize="10" fontWeight="700">水平极化振子/幕形线阵</text>
          <text x="46" y="294" textAnchor="middle" fill="var(--c-ink2, #57534e)" fontSize="9">钢拉线</text>
          {/* Low Takeoff Elevation Lobe */}
          <path d="M 176 204 C 228 164, 246 112, 232 94 C 216 82, 196 138, 176 204 Z" fill="var(--c-beam, #c2410c)" fillOpacity="0.2" stroke="var(--c-beam, #c2410c)" strokeWidth="1.6" />
          <text x="216" y="84" textAnchor="middle" fill="var(--c-beam, #c2410c)" fontSize="9.5" fontWeight="700">低仰角 Δ≈12°</text>
          <text x="128" y="376" textAnchor="middle" fill="var(--c-ink, #1c1917)" fontSize="10" fontFamily="monospace">
            sin Δ ≈ λ / (4h)
          </text>
          <text x="128" y="438" textAnchor="middle" fill="var(--c-ink2, #57534e)" fontSize="10.5">
            架得越高起飞角越低，单跳越远
          </text>

          {/* Right: Ionosphere F2 Refraction, Skip Zone & OTH Ship/Aircraft */}
          <text x="448" y="40" textAnchor="middle" fill="var(--c-ink, #1c1917)" fontSize="12.5" fontWeight="700">
            电离层 F2 层折射、寂静区与超视距舰机识别
          </text>
          {/* Curved Ionosphere F2 Layer Band */}
          <path d="M 272 132 Q 448 64 624 132 L 624 168 Q 448 100 272 168 Z" fill="#6366f1" fillOpacity="0.2" stroke="#4f46e5" strokeWidth="1.4" />
          <text x="448" y="114" textAnchor="middle" fill="#4338ca" fontSize="10.5" fontWeight="700">电离层 F2 层（250–350 km · MUF = f<tspan dy="2.5" fontSize="7.5">c</tspan><tspan dy="-2.5"> sec φ₀）</tspan></text>
          {/* Curved Earth / Ocean Surface */}
          <path d="M 272 356 Q 448 294 624 366 L 624 410 L 272 410 Z" fill="#0284c7" fillOpacity="0.14" stroke="#0369a1" strokeWidth="1.8" />
          {/* TX Site on Left */}
          <circle cx="298" cy="346" r="5" fill="var(--c-beam, #c2410c)" />
          <text x="298" y="372" textAnchor="middle" fill="var(--c-beam, #c2410c)" fontSize="9.5" fontWeight="700">短波站</text>
          {/* Skip Zone Bracket */}
          <path d="M 314 334 Q 388 308 468 318" fill="none" stroke="#dc2626" strokeWidth="2.5" strokeDasharray="5 4" />
          <text x="394" y="344" textAnchor="middle" fill="#dc2626" fontSize="10" fontWeight="700">寂静区 (Skip Zone)</text>
          {/* High-angle ray escaping space */}
          <line x1="298" y1="346" x2="364" y2="74" stroke="var(--c-ink2, #78716c)" strokeWidth="1.4" strokeDasharray="4 4" />
          <text x="348" y="72" textAnchor="middle" fill="var(--c-ink2, #57534e)" fontSize="9">高仰角穿透</text>
          {/* Oblique Refracted Skywave Hop to OTH Ship & Aircraft */}
          <path d="M 298 346 Q 436 120 568 334" fill="none" stroke="var(--c-beam, #c2410c)" strokeWidth="2.6" />
          <path d="M 298 346 Q 456 108 594 214" fill="none" stroke="var(--c-phase, #0f766e)" strokeWidth="2" strokeDasharray="5 3" />
          {/* OTH Targets */}
          <polygon points="552,334 590,334 584,344 558,344" fill="var(--c-beam, #c2410c)" />
          <text x="572" y="362" textAnchor="middle" fill="var(--c-beam, #c2410c)" fontSize="9.5" fontWeight="700">远洋舰船</text>
          <polygon points="586,214 612,208 604,222" fill="var(--c-phase, #0f766e)" />
          <text x="588" y="200" textAnchor="middle" fill="var(--c-phase, #0f766e)" fontSize="9.5" fontWeight="700">超视距飞机</text>
          <text x="448" y="438" textAnchor="middle" fill="var(--c-ink2, #57534e)" fontSize="10.5">
            单跳 1000–3500 km · 兼具远程通信与 OTH 超视距早期预警能力
          </text>
        </svg>
      );

    case 'prop-multipath-scene':
      return (
        <svg {...commonProps}>
          <rect width="640" height="480" fill="var(--c-sunk, #f4f1ea)" />
          <line x1="320" y1="28" x2="320" y2="452" stroke="var(--c-rule, rgba(0,0,0,0.12))" strokeDasharray="4 4" />

          {/* Left: Random Phasor Sum -> Half-Wavelength 20 dB Deep Fade */}
          <text x="160" y="40" textAnchor="middle" fill="var(--c-ink, #1c1917)" fontSize="13" fontWeight="700">
            小尺度衰落：多径随机相量叠加与 λ/2 深谷
          </text>
          <rect x="28" y="64" width="264" height="174" rx="6" fill="var(--c-paper, #fff)" stroke="var(--c-rule, rgba(0,0,0,0.16))" />
          <text x="160" y="84" textAnchor="middle" fill="var(--c-ink2, #57534e)" fontSize="10">
            复平面随机相量合成（直射 + 反射 + 绕射 + 散射）
          </text>
          {/* Phasor vectors */}
          <g transform="translate(88, 178)">
            <line x1="0" y1="0" x2="64" y2="-38" stroke="#0284c7" strokeWidth="2.4" />
            <line x1="64" y1="-38" x2="112" y2="-16" stroke="#d97706" strokeWidth="2.2" />
            <line x1="112" y1="-16" x2="96" y2="22" stroke="#0f766e" strokeWidth="2" />
            <line x1="96" y1="22" x2="124" y2="8" stroke="#7c3aed" strokeWidth="1.8" />
            {/* Resultant Vector */}
            <line x1="0" y1="0" x2="124" y2="8" stroke="var(--c-beam, #c2410c)" strokeWidth="2.8" strokeDasharray="5 3" />
            <circle cx="124" cy="8" r="4.5" fill="var(--c-beam, #c2410c)" />
            <text x="28" y="-26" fill="#0284c7" fontSize="9">直射</text>
            <text x="96" y="-32" fill="#d97706" fontSize="9">幕墙反射</text>
            <text x="64" y="28" fill="var(--c-beam, #c2410c)" fontSize="10" fontWeight="700">合成包络 |r(t)|</text>
          </g>
          {/* Rayleigh Fast Fading Waveform */}
          <rect x="28" y="254" width="264" height="146" rx="6" fill="var(--c-paper, #fff)" stroke="var(--c-rule, rgba(0,0,0,0.16))" />
          <text x="160" y="274" textAnchor="middle" fill="var(--c-ink, #1c1917)" fontSize="10.5" fontWeight="700">
            终端移动半波长（λ/2）即陷入 −20 dB 相消深谷
          </text>
          <path
            d="M 44 322 Q 66 296 86 322 Q 100 384 114 322 Q 138 294 162 324 Q 178 386 194 320 Q 222 296 246 322 Q 262 356 276 318"
            fill="none"
            stroke="var(--c-beam, #c2410c)"
            strokeWidth="2.2"
          />
          <line x1="44" y1="322" x2="276" y2="322" stroke="var(--c-ink2, #78716c)" strokeDasharray="4 3" />
          <text x="108" y="392" textAnchor="middle" fill="var(--c-beam, #c2410c)" fontSize="9.5" fontWeight="700">−20 dB 深衰落</text>
          <text x="160" y="438" textAnchor="middle" fill="var(--c-ink2, #57534e)" fontSize="10">
            NLOS 服从瑞利分布 · 强直射径（K 因子）转为莱斯分布
          </text>

          {/* Right: Power Delay Profile (PDP) <-> Coherence Bandwidth Dual */}
          <text x="480" y="40" textAnchor="middle" fill="var(--c-ink, #1c1917)" fontSize="13" fontWeight="700">
            时延扩展与频选衰落：时域 PDP ↔ 频域 B<tspan dy="3" fontSize="9">c</tspan>
          </text>
          {/* PDP Box */}
          <rect x="348" y="64" width="264" height="154" rx="6" fill="var(--c-paper, #fff)" stroke="var(--c-rule, rgba(0,0,0,0.16))" />
          <text x="480" y="84" textAnchor="middle" fill="var(--c-ink, #1c1917)" fontSize="10.5" fontWeight="700">
            时域功率时延谱（PDP · 均方根扩展 τ<tspan dy="2.5" fontSize="7.5">rms</tspan><tspan dy="-2.5">）</tspan>
          </text>
          <line x1="370" y1="194" x2="594" y2="194" stroke="var(--c-ink2, #57534e)" strokeWidth="1.4" />
          <line x1="370" y1="100" x2="370" y2="194" stroke="var(--c-ink2, #57534e)" strokeWidth="1.4" />
          {/* Discrete multipath taps */}
          <line x1="394" y1="194" x2="394" y2="112" stroke="#0284c7" strokeWidth="4.5" />
          <line x1="442" y1="194" x2="442" y2="132" stroke="#d97706" strokeWidth="4.5" />
          <line x1="496" y1="194" x2="496" y2="154" stroke="#0f766e" strokeWidth="4.5" />
          <line x1="548" y1="194" x2="548" y2="174" stroke="#7c3aed" strokeWidth="4.5" />
          <text x="394" y="208" textAnchor="middle" fill="#0284c7" fontSize="8.5">直射</text>
          <text x="442" y="208" textAnchor="middle" fill="#d97706" fontSize="8.5">反射</text>
          <text x="496" y="208" textAnchor="middle" fill="#0f766e" fontSize="8.5">绕射</text>
          <text x="548" y="208" textAnchor="middle" fill="#7c3aed" fontSize="8.5">散射</text>

          {/* Frequency Selective Transfer Function */}
          <rect x="348" y="246" width="264" height="154" rx="6" fill="var(--c-paper, #fff)" stroke="var(--c-phase, #0f766e)" strokeWidth="1.4" />
          <text x="480" y="266" textAnchor="middle" fill="var(--c-phase, #0f766e)" fontSize="9.5" fontWeight="700">
            频域梳状响应（相干带宽 B<tspan dy="2.5" fontSize="7">c</tspan><tspan dy="-2.5"> ≈ 1 / 5τ</tspan><tspan dy="2.5" fontSize="7">rms</tspan><tspan dy="-2.5">）</tspan>
          </text>
          <path
            d="M 366 322 Q 394 288 422 326 Q 440 374 458 318 Q 486 286 514 328 Q 534 374 554 316 Q 576 292 598 326"
            fill="none"
            stroke="var(--c-phase, #0f766e)"
            strokeWidth="2.4"
          />
          <line x1="458" y1="290" x2="514" y2="290" stroke="var(--c-ink, #1c1917)" strokeWidth="1.4" />
          <text x="486" y="284" textAnchor="middle" fill="var(--c-ink, #1c1917)" fontSize="9.5" fontWeight="700" fontFamily="monospace">B<tspan dy="2.5" fontSize="7">c</tspan></text>
          <text x="480" y="388" textAnchor="middle" fill="var(--c-ink2, #57534e)" fontSize="9">
            OFDM 子载波与循环前缀（CP &gt; τ<tspan dy="2.5" fontSize="7">max</tspan><tspan dy="-2.5">）抗码间串扰</tspan>
          </text>
          <text x="480" y="438" textAnchor="middle" fill="var(--c-ink2, #57534e)" fontSize="10">
            多径既致深衰落，又为 Massive MIMO 提供空间自由度
          </text>
        </svg>
      );

    case 'ch01-scale-scene':
      return (
        <svg {...commonProps}>
          <rect width="640" height="480" fill="var(--c-sunk, #f4f1ea)" />
          <line x1="336" y1="28" x2="336" y2="452" stroke="var(--c-rule, rgba(0,0,0,0.12))" strokeDasharray="4 4" />

          {/* Left: 6-Order-of-Magnitude Electrical Scale Ruler */}
          <text x="168" y="40" textAnchor="middle" fill="var(--c-ink, #1c1917)" fontSize="13" fontWeight="700">
            六阶数量级物理波长与天线尺度对照（λ = c/f）
          </text>
          {[
            { y: 84, band: '中波 AM · 1 MHz', lam: 'λ = 300 m', ant: 'λ/4 拉线铁塔 ≈ 75 m', w: 236, color: '#0369a1' },
            { y: 162, band: 'VHF 调频 · 100 MHz', lam: 'λ = 3.0 m', ant: 'λ/2 铜偶极子 ≈ 1.5 m', w: 176, color: '#0f766e' },
            { y: 240, band: '5G Sub-6 · 3.5 GHz', lam: 'λ = 8.6 cm', ant: '微带贴片（FR-4）≈ 2.1 cm', w: 118, color: '#d97706' },
            { y: 318, band: '毫米波 · 28 / 77 GHz', lam: 'λ = 10.7 / 3.9 mm', ant: '芯片级封装 AiP ≈ 2–5 mm', w: 62, color: '#c2410c' },
          ].map((row) => (
            <g key={row.band}>
              <rect x="28" y={row.y} width="280" height="62" rx="6" fill="var(--c-paper, #fff)" stroke="var(--c-rule, rgba(0,0,0,0.14))" />
              <text x="40" y={row.y + 20} fill="var(--c-ink, #1c1917)" fontSize="10.5" fontWeight="700">{row.band}</text>
              <text x="296" y={row.y + 20} textAnchor="end" fill={row.color} fontSize="10" fontWeight="700" fontFamily="monospace">{row.lam}</text>
              <rect x="40" y={row.y + 30} width={row.w} height="10" rx="3" fill={row.color} fillOpacity="0.82" />
              <text x="40" y={row.y + 54} fill="var(--c-ink2, #57534e)" fontSize="9.5">{row.ant}</text>
            </g>
          ))}
          <text x="168" y="438" textAnchor="middle" fill="var(--c-ink2, #57534e)" fontSize="10.5">
            不同频段天线形态迥异，但电尺寸始终锚定在 λ/4 – λ/2 量级
          </text>

          {/* Right: Lumped Circuit vs Distributed Wave Criterion + Dielectric Shortening */}
          <text x="488" y="40" textAnchor="middle" fill="var(--c-ink, #1c1917)" fontSize="13" fontWeight="700">
            电路 vs 电磁场分界判据（ℓ / λ）
          </text>
          <rect x="358" y="72" width="254" height="114" rx="6" fill="var(--c-paper, #fff)" stroke="#0f766e" strokeWidth="1.4" />
          <text x="485" y="94" textAnchor="middle" fill="#0f766e" fontSize="11" fontWeight="700">
            集总电路区：ℓ ≪ λ / 10
          </text>
          <line x1="386" y1="126" x2="584" y2="126" stroke="#0f766e" strokeWidth="2.4" />
          <circle cx="485" cy="126" r="14" fill="var(--c-paper, #fff)" stroke="#0f766e" strokeWidth="2" />
          <text x="485" y="130" textAnchor="middle" fill="#0f766e" fontSize="9.5" fontWeight="700">KVL</text>
          <text x="485" y="160" textAnchor="middle" fill="var(--c-ink2, #57534e)" fontSize="9.5">
            沿线相位几乎处处相同 · 几乎不向外辐射
          </text>
          <text x="485" y="176" textAnchor="middle" fill="var(--c-ink2, #57534e)" fontSize="9">
            例：50 Hz 导线 10 cm → ℓ/λ ≈ 1.7 × 10⁻⁸
          </text>

          <rect x="358" y="204" width="254" height="122" rx="6" fill="var(--c-paper, #fff)" stroke="#c2410c" strokeWidth="1.6" />
          <text x="485" y="226" textAnchor="middle" fill="#c2410c" fontSize="11" fontWeight="700">
            分布辐射区（天线）：ℓ ≥ λ / 10
          </text>
          <path d="M 384 264 Q 418 236 452 264 T 520 264 T 586 264" fill="none" stroke="#c2410c" strokeWidth="2.4" />
          <text x="485" y="294" textAnchor="middle" fill="var(--c-ink2, #57534e)" fontSize="9.5">
            电流相位显著滞后 · 电磁场脱离导体高效辐射
          </text>
          <text x="485" y="312" textAnchor="middle" fill="var(--c-ink2, #57534e)" fontSize="9">
            例：2.45 GHz 10 cm 导线 → ℓ/λ ≈ 0.82（强辐射体）
          </text>

          {/* Dielectric Shortening Card */}
          <rect x="358" y="344" width="254" height="66" rx="6" fill="var(--c-paper, #fff)" stroke="#0369a1" strokeWidth="1.4" />
          <text x="485" y="366" textAnchor="middle" fill="#0369a1" fontSize="10.5" fontWeight="700">
            介质缩短效应：λ<tspan dy="2.5" fontSize="7.5">g</tspan><tspan dy="-2.5"> = λ₀ / √ε</tspan><tspan dy="2.5" fontSize="7.5">r</tspan>
          </text>
          <text x="485" y="388" textAnchor="middle" fill="var(--c-ink2, #57534e)" fontSize="9.5">
            高 ε<tspan dy="2" fontSize="7">r</tspan><tspan dy="-2"> 陶瓷基板将天线物理尺寸压缩至空气中的 1/√ε</tspan><tspan dy="2" fontSize="7">r</tspan>
          </text>
          <text x="488" y="438" textAnchor="middle" fill="var(--c-ink2, #57534e)" fontSize="10.5">
            决定物理规律的不是绝对厘米数，而是电尺寸 ℓ/λ
          </text>
        </svg>
      );

    case 'ch03-vna-scene':
      return (
        <svg {...commonProps}>
          <rect width="640" height="480" fill="var(--c-sunk, #f4f1ea)" />
          <line x1="316" y1="28" x2="316" y2="452" stroke="var(--c-rule, rgba(0,0,0,0.12))" strokeDasharray="4 4" />

          {/* Left: Smith Chart Reflection Coefficient & VSWR=2 Matching Circle */}
          <text x="158" y="40" textAnchor="middle" fill="var(--c-ink, #1c1917)" fontSize="13" fontWeight="700">
            史密斯圆图（复 Γ 平面）与阻抗匹配边界
          </text>
          <g transform="translate(158, 212)">
            {/* Outer |Gamma|=1 circle */}
            <circle cx="0" cy="0" r="118" fill="var(--c-paper, #fff)" stroke="var(--c-ink, #1c1917)" strokeWidth="1.8" />
            {/* Real axis */}
            <line x1="-118" y1="0" x2="118" y2="0" stroke="var(--c-rule, rgba(0,0,0,0.28))" strokeWidth="1.2" />
            {/* Constant resistance circle r=1 */}
            <circle cx="59" cy="0" r="59" fill="none" stroke="var(--c-ink2, #78716c)" strokeWidth="1.1" strokeDasharray="4 3" />
            {/* Constant reactance arcs */}
            <path d="M 0 -118 A 118 118 0 0 0 118 0" fill="none" stroke="var(--c-rule, rgba(0,0,0,0.22))" strokeWidth="1" />
            <path d="M 0 118 A 118 118 0 0 1 118 0" fill="none" stroke="var(--c-rule, rgba(0,0,0,0.22))" strokeWidth="1" />
            {/* VSWR=2 / S11=-10 dB circle (|Gamma| = 1/3 -> r = 39.3) */}
            <circle cx="0" cy="0" r="39.3" fill="var(--c-phase, #0f766e)" fillOpacity="0.14" stroke="var(--c-phase, #0f766e)" strokeWidth="2" strokeDasharray="5 3" />
            {/* Impedance frequency sweep locus passing through 50 Ohm center */}
            <path d="M -52 72 Q -68 -24 -4 -8 Q 42 4 64 -48" fill="none" stroke="var(--c-beam, #c2410c)" strokeWidth="2.6" />
            {/* Matched 50 Ohm Center */}
            <circle cx="0" cy="0" r="4.5" fill="var(--c-phase, #0f766e)" />
            <text x="10" y="-12" fill="var(--c-phase, #0f766e)" fontSize="9.5" fontWeight="700">50 Ω（Γ=0）</text>
            <text x="0" y="54" textAnchor="middle" fill="var(--c-phase, #0f766e)" fontSize="9" fontWeight="700">VSWR ≤ 2（|S₁₁| ≤ −10 dB）</text>
            <text x="-112" y="-6" fill="var(--c-ink2, #57534e)" fontSize="9">短路</text>
            <text x="92" y="-6" fill="var(--c-ink2, #57534e)" fontSize="9">开路</text>
            <text x="0" y="-125" textAnchor="middle" fill="var(--c-ink2, #57534e)" fontSize="9">上半圆：感性（+jX）</text>
            <text x="0" y="135" textAnchor="middle" fill="var(--c-ink2, #57534e)" fontSize="9">下半圆：容性（−jX）</text>
          </g>
          <text x="158" y="438" textAnchor="middle" fill="var(--c-ink2, #57534e)" fontSize="10.5">
            扫频轨迹穿过圆心越深，反射功率 |Γ|² 越趋近于零
          </text>

          {/* Right: Benchtop VNA + SOLT Calibration Reference Plane + S11 Dip */}
          <text x="478" y="40" textAnchor="middle" fill="var(--c-ink, #1c1917)" fontSize="13" fontWeight="700">
            VNA 端口实测拓扑：SOLT 校准面与 S₁₁ 谐振深谷
          </text>
          {/* VNA Block */}
          <rect x="340" y="72" width="112" height="84" rx="6" fill="var(--c-paper, #fff)" stroke="var(--c-ink, #1c1917)" strokeWidth="1.6" />
          <text x="396" y="102" textAnchor="middle" fill="var(--c-ink, #1c1917)" fontSize="11" fontWeight="700">矢量网络分析仪</text>
          <text x="396" y="120" textAnchor="middle" fill="var(--c-ink2, #57534e)" fontSize="9.5">Port 1 扫频源</text>
          <text x="396" y="138" textAnchor="middle" fill="var(--c-phase, #0f766e)" fontSize="9" fontFamily="monospace">b₁ / a₁ = S₁₁</text>
          {/* Coax Cable + SOLT Reference Plane */}
          <line x1="452" y1="114" x2="528" y2="114" stroke="#b45309" strokeWidth="3.5" />
          <line x1="514" y1="70" x2="514" y2="162" stroke="#c2410c" strokeWidth="1.8" strokeDasharray="5 3" />
          <text x="514" y="176" textAnchor="middle" fill="#c2410c" fontSize="9.5" fontWeight="700">SOLT 校准参考面</text>
          {/* Horn AUT + Absorber */}
          <polygon points="528,104 528,124 574,142 574,86" fill="#d97706" fillOpacity="0.24" stroke="#b45309" strokeWidth="1.8" />
          <text x="556" y="158" textAnchor="middle" fill="var(--c-ink, #1c1917)" fontSize="9.5" fontWeight="700">待测天线</text>
          {/* Absorber wall */}
          <polyline points="596,76 606,86 596,96 606,106 596,116 606,126 596,136 606,146 596,156" fill="none" stroke="#334155" strokeWidth="2.2" />
          <text x="602" y="172" textAnchor="middle" fill="var(--c-ink2, #57534e)" fontSize="8.5">吸波壁</text>

          {/* S11 Return Loss Plot */}
          <rect x="340" y="206" width="274" height="196" rx="6" fill="var(--c-paper, #fff)" stroke="var(--c-rule, rgba(0,0,0,0.18))" />
          <text x="477" y="226" textAnchor="middle" fill="var(--c-ink, #1c1917)" fontSize="10.5" fontWeight="700">
            回波损耗曲线 |S₁₁(f)|（dB）与 −10 dB 阻抗带宽
          </text>
          {/* Axes & -10 dB line */}
          <line x1="364" y1="244" x2="598" y2="244" stroke="var(--c-ink2, #78716c)" strokeWidth="1" />
          <line x1="364" y1="286" x2="598" y2="286" stroke="var(--c-phase, #0f766e)" strokeWidth="1.4" strokeDasharray="5 3" />
          <text x="366" y="280" fill="var(--c-phase, #0f766e)" fontSize="8.5" fontWeight="700">−10 dB（90% 功率馈入）</text>
          {/* S11 Deep Resonance Dip */}
          <path d="M 366 250 Q 422 254 446 286 Q 466 364 478 364 Q 490 364 510 286 Q 534 254 596 250" fill="none" stroke="var(--c-beam, #c2410c)" strokeWidth="2.5" />
          {/* Bandwidth Bracket */}
          <line x1="446" y1="286" x2="446" y2="380" stroke="var(--c-phase, #0f766e)" strokeWidth="1" strokeDasharray="3 3" />
          <line x1="510" y1="286" x2="510" y2="380" stroke="var(--c-phase, #0f766e)" strokeWidth="1" strokeDasharray="3 3" />
          <line x1="446" y1="376" x2="510" y2="376" stroke="var(--c-phase, #0f766e)" strokeWidth="2" />
          <text x="478" y="394" textAnchor="middle" fill="var(--c-phase, #0f766e)" fontSize="9.5" fontWeight="700">阻抗带宽 BW</text>
          <text x="518" y="358" fill="var(--c-beam, #c2410c)" fontSize="9" fontWeight="700">谐振 −30 dB</text>

          <text x="478" y="438" textAnchor="middle" fill="var(--c-ink2, #57534e)" fontSize="10.5">
            先经开/短/负载（SOLT）消除电缆相移，再直读端口真实阻抗
          </text>
        </svg>
      );
  }
};
