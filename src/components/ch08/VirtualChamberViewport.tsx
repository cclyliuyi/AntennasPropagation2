/**
 * Realistic SVG Visual Viewports for the Virtual Microwave Anechoic Chamber (Ch08 §8.4)
 * - FarFieldChamberViewport: absorber-lined chamber, Tx source horn with rotatable
 *   polarization mount, wavefront curvature + specular wall reflection, azimuth
 *   turntable rotating realistic physical AUT hardware, and polarization alignment dial.
 * - NearFieldChamberViewport: absorber-lined planar near-field room, stationary AUT,
 *   XY dual-axis gantry + OEWG probe moving in real time, scan plane & ±θ_v valid cone.
 */

import type { NfAutPreset } from '../../kernel/mimo/nfff.ts';
import type {
  MeasurementCutPlane,
  NearFieldGantryState,
  VirtualAutId,
} from '../../kernel/mimo/virtualChamber.ts';

export interface FarFieldViewportProps {
  autId: VirtualAutId;
  autShortName: string;
  cutPlane: MeasurementCutPlane;
  autRollDeg: number;
  txPolDeg: number;
  catrMode: boolean;
  daM: number;
  rangeM: number;
  ffDistM: number;
  edgePhaseDeg: number;
  reflDb: number;
  turntableDeg: number;
  polMismatchDeg: number;
  polLossDb: number;
  liveMeasuredDb: number;
  isSweeping: boolean;
}

/** Draw pyramidal carbon-loaded polyurethane absorber wedges around the chamber interior. */
function AbsorberWalls({ width, height, reflDb }: { width: number; height: number; reflDb: number }) {
  // Higher reflectivity (> -35 dB) slightly brightens the absorber facets to signal weaker absorption
  const glare = Math.max(0, Math.min(1, (reflDb + 75) / 55));
  const toothW = 22;
  const topCount = Math.floor((width - 28) / toothW);
  const sideCount = Math.floor((height - 44) / 20);

  return (
    <g aria-hidden="true">
      {/* Chamber shielded steel outer shell */}
      <rect x="2" y="2" width={width - 4} height={height - 4} rx="10" fill="#0d1519" stroke="#283a42" strokeWidth="2" />
      {/* Subtle architectural perspective ribs on rear absorber wall */}
      <rect x="18" y="26" width={width - 36} height={height - 52} rx="4" fill="#121d23" />
      {Array.from({ length: 14 }, (_, i) => {
        const x = 36 + i * ((width - 72) / 13);
        return (
          <line
            key={`v-${i}`}
            x1={x}
            y1="26"
            x2={x}
            y2={height - 26}
            stroke="#1b2b33"
            strokeWidth="1"
            opacity="0.55"
          />
        );
      })}
      {Array.from({ length: 6 }, (_, i) => {
        const y = 44 + i * ((height - 88) / 5);
        return (
          <line
            key={`h-${i}`}
            x1="18"
            y1={y}
            x2={width - 18}
            y2={y}
            stroke="#1b2b33"
            strokeWidth="1"
            opacity="0.45"
          />
        );
      })}

      {/* Top & bottom pyramidal foam absorber cones */}
      {Array.from({ length: topCount }, (_, i) => {
        const x = 14 + i * toothW;
        const tipX = x + toothW * 0.5;
        return (
          <g key={`tb-${i}`}>
            {/* Top wedge (two facets for 3D pyramid shading) */}
            <polygon
              points={`${x},4 ${tipX},27 ${tipX},4`}
              fill={`rgba(44, 62, 72, ${0.72 + glare * 0.2})`}
            />
            <polygon
              points={`${tipX},4 ${tipX},27 ${x + toothW},4`}
              fill={`rgba(24, 37, 44, ${0.88})`}
            />
            {/* Bottom wedge */}
            <polygon
              points={`${x},${height - 4} ${tipX},${height - 27} ${tipX},${height - 4}`}
              fill={`rgba(40, 58, 68, ${0.72 + glare * 0.2})`}
            />
            <polygon
              points={`${tipX},${height - 4} ${tipX},${height - 27} ${x + toothW},${height - 4}`}
              fill={`rgba(20, 32, 38, ${0.9})`}
            />
          </g>
        );
      })}

      {/* Left & right wall absorber wedges */}
      {Array.from({ length: sideCount }, (_, i) => {
        const y = 24 + i * 20;
        const tipY = y + 10;
        return (
          <g key={`lr-${i}`}>
            <polygon points={`4,${y} 21,${tipY} 4,${tipY}`} fill="#263842" />
            <polygon points={`4,${tipY} 21,${tipY} 4,${y + 20}`} fill="#16232a" />
            <polygon points={`${width - 4},${y} ${width - 21},${tipY} ${width - 4},${tipY}`} fill="#263842" />
            <polygon points={`${width - 4},${tipY} ${width - 21},${tipY} ${width - 4},${y + 20}`} fill="#16232a" />
          </g>
        );
      })}
    </g>
  );
}

/** Realistic physical AUT silhouette rendered mounted on the azimuth turntable. */
function PhysicalAutModel({ autId, turntableDeg }: { autId: VirtualAutId; turntableDeg: number }) {
  // Visual rotation around turntable center (0, 0). Clamp extreme foreshortening slightly so antenna stays recognizable.
  return (
    <g transform={`rotate(${turntableDeg.toFixed(1)})`}>
      {/* Bore-sight pointing indicator arrow (points toward -x = toward Tx horn when turntableDeg = 0) */}
      <line x1="-18" y1="0" x2="-52" y2="0" stroke="#2dd4bf" strokeWidth="1.4" strokeDasharray="3 2" opacity="0.85" />
      <polygon points="-56,0 -48,-3.5 -48,3.5" fill="#2dd4bf" opacity="0.9" />

      {autId === 'dipole' && (
        <g>
          {/* Coaxial balun support boom */}
          <rect x="0" y="-3" width="22" height="6" rx="1.5" fill="#64748b" stroke="#cbd5e1" strokeWidth="0.8" />
          {/* Central feed insulator block */}
          <rect x="-5" y="-6" width="10" height="12" rx="2" fill="#0f172a" stroke="#d97706" strokeWidth="1.2" />
          {/* Upper & lower brass half-wave dipole arms */}
          <rect x="-3" y="-36" width="6" height="29" rx="3" fill="url(#brassGrad)" stroke="#fef3c7" strokeWidth="0.6" />
          <rect x="-3" y="7" width="6" height="29" rx="3" fill="url(#brassGrad)" stroke="#fef3c7" strokeWidth="0.6" />
          {/* Feedpoint terminal dots */}
          <circle cx="0" cy="-3" r="1.6" fill="#f97316" />
          <circle cx="0" cy="3" r="1.6" fill="#f97316" />
        </g>
      )}

      {autId === 'horn20' && (
        <g>
          {/* Waveguide feed neck & SMA-to-WR90 adapter */}
          <rect x="8" y="-8" width="18" height="16" rx="1.5" fill="#475569" stroke="#cbd5e1" strokeWidth="0.8" />
          <rect x="19" y="-12" width="4" height="24" rx="1" fill="#94a3b8" />
          {/* Flared copper/gold pyramidal horn */}
          <polygon
            points="8,-8 -22,-24 -22,24 8,8"
            fill="url(#hornGrad)"
            stroke="#fbbf24"
            strokeWidth="1.1"
          />
          {/* Inner horn cavity aperture */}
          <rect x="-25" y="-25" width="4.5" height="50" rx="1" fill="#1e293b" stroke="#f59e0b" strokeWidth="1" />
        </g>
      )}

      {autId === 'patch_ula8' && (
        <g>
          {/* Mounting aluminum backplate */}
          <rect x="2" y="-38" width="6" height="76" rx="1.5" fill="#64748b" stroke="#cbd5e1" strokeWidth="0.7" />
          {/* Rogers dielectric substrate */}
          <rect x="-5" y="-36" width="7" height="72" rx="1" fill="#134e4a" stroke="#2dd4bf" strokeWidth="0.8" />
          {/* 8 copper microstrip patch elements along aperture */}
          {Array.from({ length: 8 }, (_, idx) => {
            const py = -31 + idx * 8.4;
            return (
              <rect
                key={idx}
                x="-8.5"
                y={py}
                width="3.8"
                height="5.6"
                rx="0.6"
                fill="#ea580c"
                stroke="#fed7aa"
                strokeWidth="0.4"
              />
            );
          })}
        </g>
      )}

      {autId === 'taylor40' && (
        <g>
          {/* Heavy precision low-SLL slotted aperture frame */}
          <rect x="2" y="-42" width="8" height="84" rx="2" fill="#334155" stroke="#94a3b8" strokeWidth="0.9" />
          <rect x="-6" y="-40" width="8" height="80" rx="1.5" fill="#1e293b" stroke="#38bdf8" strokeWidth="0.9" />
          {/* Tapered excitation slot indicators (brighter center, softer edges) */}
          {Array.from({ length: 9 }, (_, idx) => {
            const norm = Math.abs(idx - 4) / 4;
            const py = -34 + idx * 8.2;
            const w = 1 - 0.65 * norm * norm;
            return (
              <rect
                key={idx}
                x="-8"
                y={py}
                width="3"
                height="4.8"
                rx="0.6"
                fill="#2dd4bf"
                opacity={0.25 + 0.75 * w}
              />
            );
          })}
        </g>
      )}
    </g>
  );
}

export function FarFieldChamberViewport({
  autId,
  autShortName,
  cutPlane,
  autRollDeg,
  txPolDeg,
  catrMode,
  daM,
  rangeM,
  ffDistM,
  edgePhaseDeg,
  reflDb,
  turntableDeg,
  polMismatchDeg,
  polLossDb,
  liveMeasuredDb,
  isSweeping,
}: FarFieldViewportProps) {
  const width = 680;
  const height = 258;
  const txX = 96;
  const autX = 528;
  const midY = 132;
  const isNearDistorted = !catrMode && rangeM < ffDistM * 0.99;

  // Wavefront curvature: straight vertical lines when far-field/CATR, curved spherical arcs when R < Rff
  const curveDepth = catrMode
    ? 2
    : Math.min(26, Math.max(3, (ffDistM / Math.max(rangeM, 0.4)) * 7));

  const reflOpacity = Math.min(0.95, Math.max(0.14, (reflDb + 82) / 56));
  const reflWidth = reflDb > -35 ? 2.2 : 1.3;

  // Polarization alignment dial vectors (at top-left inside chamber)
  const dialCx = 66;
  const dialCy = 66;
  const dialR = 22;
  const txRad = (txPolDeg * Math.PI) / 180;
  const txPolDx = Math.sin(txRad) * (dialR - 4);
  const txPolDy = -Math.cos(txRad) * (dialR - 4);
  const autRad = (autRollDeg * Math.PI) / 180;
  const autPolDx = Math.sin(autRad) * (dialR - 4);
  const autPolDy = -Math.cos(autRad) * (dialR - 4);

  const polStateLabel =
    polMismatchDeg <= 5
      ? '同极化对准'
      : polMismatchDeg >= 85
        ? '正交交叉极化'
        : `失配 Δχ=${polMismatchDeg.toFixed(0)}°`;

  return (
    <div
      style={{
        position: 'relative',
        borderRadius: 12,
        overflow: 'hidden',
        border: '1px solid var(--c-rule)',
        background: '#0d1519',
      }}
    >
      <svg
        viewBox={`0 0 ${width} ${height}`}
        style={{ width: '100%', height: 'auto', display: 'block' }}
        role="img"
        aria-label={`远场虚拟微波暗室视图：待测天线 ${autShortName}，转台方位角 ${turntableDeg.toFixed(1)} 度，极化夹角 ${polMismatchDeg.toFixed(0)} 度`}
      >
        <defs>
          <linearGradient id="brassGrad" x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="#b45309" />
            <stop offset="50%" stopColor="#fbbf24" />
            <stop offset="100%" stopColor="#92400e" />
          </linearGradient>
          <linearGradient id="hornGrad" x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="#d97706" />
            <stop offset="55%" stopColor="#f59e0b" />
            <stop offset="100%" stopColor="#92400e" />
          </linearGradient>
          <radialGradient id="quietZoneGrad" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="#2dd4bf" stopOpacity="0.14" />
            <stop offset="100%" stopColor="#2dd4bf" stopOpacity="0.02" />
          </radialGradient>
        </defs>

        <AbsorberWalls width={width} height={height} reflDb={reflDb} />

        {/* Distance Dimension Guide Bar */}
        <g opacity="0.8">
          <line x1={txX + 26} y1="42" x2={autX - 60} y2="42" stroke="#64748b" strokeWidth="1" strokeDasharray="3 3" />
          <line x1={txX + 26} y1="37" x2={txX + 26} y2="47" stroke="#94a3b8" strokeWidth="1.2" />
          <line x1={autX - 60} y1="37" x2={autX - 60} y2="47" stroke="#94a3b8" strokeWidth="1.2" />
          <rect x="242" y="32" width="166" height="19" rx="4" fill="#0f1b21" stroke="#2c444e" strokeWidth="0.9" />
          <text
            x="325"
            y="45"
            textAnchor="middle"
            fontSize="10.5"
            fill={isNearDistorted ? '#fb923c' : '#5eead4'}
            fontFamily="var(--font-mono)"
          >
            {catrMode
              ? `CATR 准直静区 · Δφ≈3°`
              : `R = ${rangeM.toFixed(1)} m (${(rangeM / Math.max(ffDistM, 0.01)).toFixed(2)}×R_ff)`}
          </text>
        </g>

        {/* Left: Transmitting Source Tower OR CATR Offset Parabolic Collimator */}
        {catrMode ? (
          <g>
            {/* CATR Feed Horn aimed at offset parabolic reflector */}
            <g transform="translate(154, 186) rotate(-145)">
              <polygon points="-10,-6 8,-13 8,13 -10,6" fill="url(#hornGrad)" stroke="#fde68a" strokeWidth="0.9" />
            </g>
            <rect x="148" y="196" width="12" height="34" fill="#475569" />
            {/* Serrated offset parabolic reflector */}
            <path
              d="M 102 52 Q 52 132 102 212"
              fill="none"
              stroke="#e2e8f0"
              strokeWidth="4.5"
              strokeLinecap="round"
            />
            <path d="M 97 56 Q 48 132 97 208" fill="none" stroke="#38bdf8" strokeWidth="1.4" opacity="0.8" />
            {/* Feed-to-reflector illumination rays */}
            {[74, 132, 190].map((ry) => (
              <line
                key={ry}
                x1="146"
                y1="181"
                x2={ry === 132 ? 77 : 92}
                y2={ry}
                stroke="#f59e0b"
                strokeWidth="1.2"
                strokeDasharray="3 2"
                opacity="0.75"
              />
            ))}
            {/* Collimated plane-wave rays */}
            {[74, 103, 132, 161, 190].map((ry) => (
              <line
                key={`c-${ry}`}
                x1={ry === 132 ? 80 : 94}
                y1={ry}
                x2={autX - 62}
                y2={ry}
                stroke="#2dd4bf"
                strokeWidth="1.35"
                opacity="0.75"
              />
            ))}
            <text x="114" y="226" textAnchor="middle" fontSize="9.5" fill="#cbd5e1" fontFamily="var(--font-sans)">
              偏置抛物反射面 + 馈源
            </text>
          </g>
        ) : (
          <g>
            {/* Telescoping Tx Source Mast */}
            <rect x={txX - 18} y={midY + 12} width="12" height="90" rx="2" fill="#334155" stroke="#64748b" strokeWidth="0.9" />
            <rect x={txX - 28} y="218" width="32" height="10" rx="2" fill="#475569" />
            {/* Rotatable Polarization Flange Ring */}
            <circle cx={txX - 12} cy={midY} r="15" fill="#1e293b" stroke="#38bdf8" strokeWidth="1.4" />
            {/* Tx Horn */}
            <polygon
              points={`${txX - 4},${midY - 7} ${txX + 24},${midY - 19} ${txX + 24},${midY + 19} ${txX - 4},${midY + 7}`}
              fill="url(#hornGrad)"
              stroke="#fde68a"
              strokeWidth="1"
            />
            {/* Polarization orientation tick on Tx horn aperture */}
            <g transform={`translate(${txX + 18}, ${midY}) rotate(${txPolDeg})`}>
              <line x1="0" y1="-12" x2="0" y2="12" stroke="#5eead4" strokeWidth="2.2" strokeLinecap="round" />
              <polygon points="0,-15 -3,-9 3,-9" fill="#5eead4" />
            </g>
            <rect x={txX - 46} y="226" width="92" height="17" rx="4" fill="rgba(13, 21, 25, 0.86)" />
            <text x={txX} y="238" textAnchor="middle" fontSize="9.5" fill="#e2e8f0" fontFamily="var(--font-sans)">
              发射源喇叭 (Tx)
            </text>

            {/* Propagating Wavefront Arcs (curved when spherical, flat when far-field) */}
            {[178, 246, 314, 382, 444].map((wx, i) => {
              const spanY = 34 + i * 10;
              const bend = curveDepth * (0.65 + i * 0.12);
              const color = isNearDistorted ? '#fb923c' : '#2dd4bf';
              return (
                <path
                  key={wx}
                  d={`M ${wx - bend} ${midY - spanY} Q ${wx + bend} ${midY} ${wx - bend} ${midY + spanY}`}
                  fill="none"
                  stroke={color}
                  strokeWidth={i === 4 ? 2.0 : 1.4}
                  opacity={0.35 + i * 0.12}
                />
              );
            })}
            {/* Direct bore-sight ray */}
            <line
              x1={txX + 25}
              y1={midY}
              x2={autX - 58}
              y2={midY}
              stroke={isNearDistorted ? '#fb923c' : '#2dd4bf'}
              strokeWidth="1.8"
              opacity="0.9"
            />
          </g>
        )}

        {/* Specular Absorber Wall Reflection Ray (Upper & Lower Multipath) */}
        <g opacity={reflOpacity}>
          <polyline
            points={`${txX + 24},${midY} 312,28 ${autX - 24},${midY - 6}`}
            fill="none"
            stroke="#f97316"
            strokeWidth={reflWidth}
            strokeDasharray="5 4"
          />
          <circle cx="312" cy="28" r="4" fill="#f97316" opacity="0.85" />
          <text
            x="312"
            y="72"
            textAnchor="middle"
            fontSize="9.5"
            fill="#fdba74"
            fontFamily="var(--font-mono)"
          >
            壁面镜面反射 {reflDb} dB
          </text>
        </g>

        {/* Quiet Zone Circle & Azimuth Positioner Turntable */}
        <g>
          {/* Quiet Zone Envelope */}
          <circle
            cx={autX}
            cy={midY}
            r="64"
            fill="url(#quietZoneGrad)"
            stroke="#2dd4bf"
            strokeWidth="1.2"
            strokeDasharray="5 4"
            opacity="0.72"
          />
          <text
            x={autX}
            y="58"
            textAnchor="middle"
            fontSize="9.5"
            fill="#99f6e4"
            fontFamily="var(--font-sans)"
          >
            暗室静区 (D={daM.toFixed(2)}m)
          </text>

          {/* Turntable Pedestal Base */}
          <rect x={autX - 22} y={midY + 46} width="44" height="22" rx="3" fill="#334155" stroke="#64748b" strokeWidth="1" />
          <rect x={autX - 36} y={midY + 68} width="72" height="14" rx="3" fill="#475569" stroke="#94a3b8" strokeWidth="1" />
          {/* Graduated Azimuth Turntable Disc (perspective ellipse + tick ring) */}
          <ellipse cx={autX} cy={midY + 46} rx="34" ry="8" fill="#1e293b" stroke="#38bdf8" strokeWidth="1.3" />
          <rect x={autX - 64} y={midY + 83} width="128" height="18" rx="4" fill="rgba(13, 21, 25, 0.86)" />
          <text
            x={autX}
            y={midY + 95}
            textAnchor="middle"
            fontSize="10"
            fill="#e2e8f0"
            fontFamily="var(--font-mono)"
          >
            方位转台 θ = {turntableDeg >= 0 ? `+${turntableDeg.toFixed(1)}` : turntableDeg.toFixed(1)}°
          </text>

          {/* Rotating Physical AUT Hardware */}
          <g transform={`translate(${autX}, ${midY})`}>
            <PhysicalAutModel autId={autId} turntableDeg={turntableDeg} />
          </g>
        </g>

        {/* Top-Left Embedded HUD: Polarization Alignment Compass */}
        <g>
          <rect x="24" y="34" width="124" height="74" rx="8" fill="rgba(13, 21, 25, 0.88)" stroke="#2c444e" strokeWidth="1" />
          <circle cx={dialCx} cy={dialCy + 5} r={dialR} fill="#0f172a" stroke="#334155" strokeWidth="1.1" />
          {/* AUT Reference E-Vector (rotates by autRollDeg: 0° H-plane / 90° E-plane) */}
          <line
            x1={dialCx - autPolDx}
            y1={dialCy + 5 - autPolDy}
            x2={dialCx + autPolDx}
            y2={dialCy + 5 + autPolDy}
            stroke="#f97316"
            strokeWidth="1.8"
            strokeDasharray="2 2"
          />
          {/* Tx Source E-Vector (rotates independently by txPolDeg) */}
          <line
            x1={dialCx - txPolDx}
            y1={dialCy + 5 - txPolDy}
            x2={dialCx + txPolDx}
            y2={dialCy + 5 + txPolDy}
            stroke="#2dd4bf"
            strokeWidth="2.2"
            strokeLinecap="round"
          />
          <circle cx={dialCx} cy={dialCy + 5} r="2.2" fill="#f8fafc" />
          <text x="96" y="54" fontSize="9.5" fontWeight="600" fill="#e2e8f0" fontFamily="var(--font-sans)">
            {cutPlane}面 · 极化
          </text>
          <text x="96" y="69" fontSize="9.5" fill={polMismatchDeg > 40 ? '#fb923c' : '#5eead4'} fontFamily="var(--font-mono)">
            {polStateLabel}
          </text>
          <text x="96" y="84" fontSize="9.5" fill="#cbd5e1" fontFamily="var(--font-mono)">
            PLF {polLossDb.toFixed(1)} dB
          </text>
          <text x="96" y="98" fontSize="8.5" fill="#94a3b8" fontFamily="var(--font-sans)">
            青:Tx / 橙:AUT
          </text>
        </g>

        {/* Bottom-Center Live VNA Instrument Strip (clear of Tx mast and turntable) */}
        <g>
          <rect x="198" y="196" width="230" height="34" rx="6" fill="rgba(13, 21, 25, 0.92)" stroke="#2c444e" strokeWidth="1" />
          <text x="208" y="210" fontSize="9" fill="#94a3b8" fontFamily="var(--font-sans)">
            VNA 实时接收电平 S21（{isSweeping ? '转台扫描中' : '定点锁定'}）
          </text>
          <text x="208" y="224" fontSize="11" fontWeight="600" fill="#5eead4" fontFamily="var(--font-mono)">
            {liveMeasuredDb.toFixed(2)} dB · 边缘相差 {catrMode ? '3.0°' : `${edgePhaseDeg.toFixed(1)}°`}
          </text>
        </g>
      </svg>
    </div>
  );
}

export interface NearFieldViewportProps {
  autPreset: NfAutPreset;
  daLambda: number;
  probeDistLambda: number;
  scanLambda: number;
  validAngleDeg: number;
  crossPol: boolean;
  gantry: NearFieldGantryState;
  isScanning: boolean;
}

export function NearFieldChamberViewport({
  autPreset,
  daLambda,
  probeDistLambda,
  scanLambda,
  validAngleDeg,
  crossPol,
  gantry,
  isScanning,
}: NearFieldViewportProps) {
  const width = 680;
  const height = 248;
  const autX = 166;
  const midY = 126;

  // Visual mapping of probe distance (2..8λ -> 84..210px gap) and scan plane height
  const gapPx = 68 + ((probeDistLambda - 2) / 6) * 112;
  const scanX = autX + gapPx;
  const autHalfH = Math.min(48, Math.max(22, (daLambda / 12) * 46));
  const scanHalfH = Math.min(82, Math.max(36, (scanLambda / 28) * 80));

  // Probe vertical position along the XY gantry rail from gantry.probeNormY in [-1, 1]
  const probeY = midY + gantry.probeNormY * (scanHalfH - 8);
  // Subtle perspective horizontal offset from probeNormX so user sees 2D XY motion clearly
  const probePerspX = scanX + gantry.probeNormX * 14;

  // Valid-angle cone ray extension beyond scan plane
  const rayDx = 120;
  const raySlope = (scanHalfH - autHalfH) / Math.max(gapPx, 20);
  const rayEndTopY = Math.max(30, midY - scanHalfH - rayDx * raySlope);
  const rayEndBotY = Math.min(height - 30, midY + scanHalfH + rayDx * raySlope);

  return (
    <div
      style={{
        position: 'relative',
        borderRadius: 12,
        overflow: 'hidden',
        border: '1px solid var(--c-rule)',
        background: '#0d1519',
      }}
    >
      <svg
        viewBox={`0 0 ${width} ${height}`}
        style={{ width: '100%', height: 'auto', display: 'block' }}
        role="img"
        aria-label={`平面近场测量暗室视图：探头距离 ${probeDistLambda} 波长，扫描进度 ${(gantry.progress01 * 100).toFixed(0)}%，有效角正负 ${validAngleDeg.toFixed(1)} 度`}
      >
        <defs>
          <linearGradient id="railGrad" x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="#475569" />
            <stop offset="50%" stopColor="#cbd5e1" />
            <stop offset="100%" stopColor="#64748b" />
          </linearGradient>
          <linearGradient id="dishGrad" x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="#334155" />
            <stop offset="100%" stopColor="#94a3b8" />
          </linearGradient>
        </defs>

        <AbsorberWalls width={width} height={height} reflDb={-52} />

        {/* Valid-angle cone geometry lines (explaining θ_v = arctan((L - Da)/(2d))) */}
        <g opacity="0.65">
          <line
            x1={autX}
            y1={midY - autHalfH}
            x2={scanX + rayDx}
            y2={rayEndTopY}
            stroke="#38bdf8"
            strokeWidth="1.2"
            strokeDasharray="4 3"
          />
          <line
            x1={autX}
            y1={midY + autHalfH}
            x2={scanX + rayDx}
            y2={rayEndBotY}
            stroke="#38bdf8"
            strokeWidth="1.2"
            strokeDasharray="4 3"
          />
          {/* Shaded valid angular sector */}
          <polygon
            points={`${autX},${midY - autHalfH} ${scanX + rayDx},${rayEndTopY} ${scanX + rayDx},${rayEndBotY} ${autX},${midY + autHalfH}`}
            fill="rgba(56, 189, 248, 0.06)"
          />
          <text
            x={Math.min(width - 96, scanX + 72)}
            y={Math.max(44, rayEndTopY + 14)}
            fontSize="10"
            fill="#7dd3fc"
            fontFamily="var(--font-mono)"
          >
            有效角 ±{validAngleDeg.toFixed(1)}°
          </text>
        </g>

        {/* Stationary AUT Pedestal & Physical Aperture (Left) */}
        <g>
          <rect x={autX - 42} y={midY + autHalfH + 6} width="32" height={height - (midY + autHalfH + 34)} fill="#334155" stroke="#64748b" strokeWidth="0.9" />
          <rect x={autX - 52} y={midY - 8} width="38" height="16" rx="2" fill="#475569" />

          {autPreset === 'circ_dish' ? (
            <g>
              {/* Parabolic dish profile + tripod feed */}
              <path
                d={`M ${autX - 18} ${midY - autHalfH} Q ${autX - 44} ${midY} ${autX - 18} ${midY + autHalfH}`}
                fill="none"
                stroke="#cbd5e1"
                strokeWidth="4.5"
                strokeLinecap="round"
              />
              <line x1={autX - 24} y1={midY - autHalfH + 6} x2={autX + 4} y2={midY} stroke="#94a3b8" strokeWidth="1.1" />
              <line x1={autX - 24} y1={midY + autHalfH - 6} x2={autX + 4} y2={midY} stroke="#94a3b8" strokeWidth="1.1" />
              <rect x={autX - 2} y={midY - 5} width="9" height="10" rx="1.5" fill="#f59e0b" />
            </g>
          ) : (
            <g>
              {/* Planar phased/aperture array plate */}
              <rect
                x={autX - 16}
                y={midY - autHalfH}
                width="14"
                height={autHalfH * 2}
                rx="2"
                fill="#134e4a"
                stroke="#2dd4bf"
                strokeWidth="1.2"
              />
              {Array.from({ length: 7 }, (_, i) => {
                const y = midY - autHalfH + 6 + (i / 6) * (autHalfH * 2 - 12);
                const w = autPreset === 'cosine_sq' ? Math.cos(((i - 3) / 3.5) * (Math.PI / 2)) : 1;
                return (
                  <rect
                    key={i}
                    x={autX - 4}
                    y={y - 3}
                    width="4"
                    height="6"
                    rx="0.6"
                    fill="#ea580c"
                    opacity={0.35 + 0.65 * w}
                  />
                );
              })}
            </g>
          )}

          <text x={autX - 18} y={height - 32} textAnchor="middle" fontSize="9.5" fill="#cbd5e1" fontFamily="var(--font-sans)">
            固定待测口径 (D={daLambda}λ)
          </text>
        </g>

        {/* Near-field reactive/radiating waves between AUT & Scan Plane */}
        {[0.25, 0.5, 0.75].map((f, idx) => {
          const wx = autX + gapPx * f;
          const h = autHalfH + (scanHalfH - autHalfH) * f * 0.65;
          return (
            <path
              key={idx}
              d={`M ${wx} ${midY - h} Q ${wx + 8} ${midY} ${wx} ${midY + h}`}
              fill="none"
              stroke="#2dd4bf"
              strokeWidth="1.4"
              opacity={0.28 + idx * 0.14}
            />
          );
        })}

        {/* Separation ruler d = probeDistLambda */}
        <g>
          <line x1={autX + 4} y1={midY + scanHalfH + 14} x2={scanX - 4} y2={midY + scanHalfH + 14} stroke="#94a3b8" strokeWidth="1" />
          <text
            x={(autX + scanX) * 0.5}
            y={midY + scanHalfH + 26}
            textAnchor="middle"
            fontSize="10"
            fill="#5eead4"
            fontFamily="var(--font-mono)"
          >
            z₀ = {probeDistLambda.toFixed(1)}λ
          </text>
        </g>

        {/* Precision XY Planar Scanner Gantry Frame */}
        <g>
          {/* Translucent L x L virtual scan plane parallelogram (perspective) */}
          <polygon
            points={`${scanX - 14},${midY - scanHalfH} ${scanX + 14},${midY - scanHalfH - 6} ${scanX + 14},${midY + scanHalfH - 6} ${scanX - 14},${midY + scanHalfH}`}
            fill="rgba(45, 212, 191, 0.08)"
            stroke="#2dd4bf"
            strokeWidth="1.2"
            strokeDasharray="4 3"
          />

          {/* Vertical aluminum gantry rail */}
          <rect x={scanX + 20} y="28" width="9" height={height - 56} rx="2" fill="url(#railGrad)" stroke="#94a3b8" strokeWidth="0.7" />
          {/* Top & bottom X-axis stepper beam brackets */}
          <rect x={scanX + 6} y="26" width="38" height="8" rx="1.5" fill="#475569" stroke="#cbd5e1" strokeWidth="0.6" />
          <rect x={scanX + 6} y={height - 34} width="38" height="8" rx="1.5" fill="#475569" stroke="#cbd5e1" strokeWidth="0.6" />

          {/* Moving Y-carriage sled */}
          <rect x={scanX + 16} y={probeY - 12} width="18" height="24" rx="2.5" fill="#1e293b" stroke="#38bdf8" strokeWidth="1.2" />
          {/* Telescoping probe arm + Open-Ended Rectangular Waveguide (OEWG) Probe */}
          <line x1={scanX + 16} y1={probeY} x2={probePerspX + 4} y2={probeY} stroke="#94a3b8" strokeWidth="4" />
          {/* Brass OEWG waveguide tip pointing toward AUT */}
          <rect
            x={probePerspX - 16}
            y={probeY - (crossPol ? 3.5 : 6.5)}
            width="20"
            height={crossPol ? 7 : 13}
            rx="1.2"
            fill="#f59e0b"
            stroke="#fef3c7"
            strokeWidth="0.9"
          />
          {/* Live probe sampling laser/RF glow dot */}
          <circle cx={probePerspX - 17} cy={probeY} r="4.2" fill="#2dd4bf" opacity="0.9" />
          <circle cx={probePerspX - 17} cy={probeY} r="8" fill="none" stroke="#2dd4bf" strokeWidth="1.1" opacity="0.55" />

          {/* Flexible phase-stable VNA coaxial cable curving to rear */}
          <path
            d={`M ${scanX + 34} ${probeY} C ${scanX + 62} ${probeY + 18}, ${scanX + 58} ${height - 48}, ${scanX + 82} ${height - 32}`}
            fill="none"
            stroke="#ea580c"
            strokeWidth="2"
            opacity="0.85"
          />
        </g>

        {/* Right HUD: Live OEWG Probe Complex Field Readout */}
        <g>
          <rect x={width - 196} y="34" width="172" height="94" rx="8" fill="rgba(13, 21, 25, 0.9)" stroke="#2c444e" strokeWidth="1" />
          <text x={width - 184} y="52" fontSize="10" fontWeight="600" fill="#e2e8f0" fontFamily="var(--font-sans)">
            OEWG 探头实时采点（{isScanning ? '扫描中' : '就绪'}）
          </text>
          <text x={width - 184} y="69" fontSize="9.5" fill="#94a3b8" fontFamily="var(--font-mono)">
            网格 ({gantry.probeGridX + 1}, {gantry.probeGridY + 1}) · {(gantry.progress01 * 100).toFixed(0)}%
          </text>
          <text x={width - 184} y="86" fontSize="10.5" fontWeight="600" fill="#5eead4" fontFamily="var(--font-mono)">
            |E| = {gantry.probeAmpDb.toFixed(1)} dB
          </text>
          <text x={width - 184} y="102" fontSize="10" fill="#fb923c" fontFamily="var(--font-mono)">
            ∠E = {gantry.probePhaseDeg >= 0 ? `+${gantry.probePhaseDeg.toFixed(0)}` : gantry.probePhaseDeg.toFixed(0)}°
          </text>
          <text x={width - 184} y="118" fontSize="9" fill="#cbd5e1" fontFamily="var(--font-sans)">
            波导极化：{crossPol ? '交叉极化 (旋转90°)' : '同极化主通道'}
          </text>
        </g>

        {/* Bottom-Right Scanner Legend */}
        <text x={width - 110} y={height - 32} textAnchor="middle" fontSize="9.5" fill="#cbd5e1" fontFamily="var(--font-sans)">
          XY 双轴扫描龙门架 (L={scanLambda}λ)
        </text>
      </svg>
    </div>
  );
}
