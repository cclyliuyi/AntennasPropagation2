import React, { useId, useMemo } from 'react';
import {
  buildRadiationPatternSvgData,
  getPatternProfileForPlate,
  type PatternPaletteId,
} from '../utils/antennaRadiationPattern';

export interface AntennaPatternOverlayProps {
  /** Key in ANTENNA_GALLERY_CATALOG */
  antennaId: string;
  /** Optional figureCode (e.g. '图 9.B') to select plate-specific calibrated radiation pattern */
  figureCode?: string;
  /** Compact mode for smaller atlas thumbnails */
  compact?: boolean;
  /** Optional forced visibility (e.g. toggled ON inside Lightbox) */
  forceVisible?: boolean;
}

interface PaletteStops {
  core: string;
  mid: string;
  edge: string;
  stroke: string;
  accent: string;
  dot: string;
}

const PALETTES: Record<PatternPaletteId, PaletteStops> = {
  'rf-cyan': {
    core: '#fef08a',
    mid: '#38bdf8',
    edge: '#2563eb',
    stroke: '#7dd3fc',
    accent: '#fde047',
    dot: '#38bdf8',
  },
  'rf-amber': {
    core: '#fef9c3',
    mid: '#fb923c',
    edge: '#e11d48',
    stroke: '#fdba74',
    accent: '#fef08a',
    dot: '#fb923c',
  },
  'rf-emerald': {
    core: '#fef08a',
    mid: '#34d399',
    edge: '#0284c7',
    stroke: '#6ee7b7',
    accent: '#a7f3d0',
    dot: '#34d399',
  },
  'rf-violet': {
    core: '#fae8ff',
    mid: '#c084fc',
    edge: '#3b82f6',
    stroke: '#d8b4fe',
    accent: '#7dd3fc',
    dot: '#c084fc',
  },
};

export const AntennaPatternOverlay: React.FC<AntennaPatternOverlayProps> = ({
  antennaId,
  figureCode,
  compact = false,
  forceVisible = false,
}) => {
  const rawUid = useId();
  const uid = rawUid.replace(/[^a-zA-Z0-9_-]/g, '');

  const data = useMemo(() => {
    const profile = getPatternProfileForPlate(antennaId, figureCode);
    return buildRadiationPatternSvgData(profile, 400, 300);
  }, [antennaId, figureCode]);

  const pal = PALETTES[data.profile.palette];
  const gradId = `ant-pat-grad-${uid}`;
  const coreGradId = `ant-pat-core-${uid}`;
  const glowId = `ant-pat-glow-${uid}`;
  const arrowId = `ant-pat-arrow-${uid}`;
  const secArrowId = `ant-pat-sec-arrow-${uid}`;
  const underlayLobes = data.secondaryLobes.filter((s) => !s.renderOnTop);
  const overlayLobes = data.secondaryLobes.filter((s) => s.renderOnTop);

  const { cx, cy, maxR, profile, isHeadOnBroadside } = data;
  const boresightRad = (profile.boresightDeg * Math.PI) / 180;
  const oppX = cx - maxR * 1.04 * Math.cos(boresightRad);
  const oppY = cy - maxR * 1.04 * Math.sin(boresightRad);

  // Show in-plane boresight arrow for all in-plane patterns AND 3D forward-projecting MIMO beams
  const showPrimaryArrow =
    !isHeadOnBroadside || profile.broadsideHeadOn === 'mimo-3d-front';

  // Position of optional circular-polarization helical curl ring
  const swirlCx = isHeadOnBroadside ? cx : cx + maxR * 0.56 * Math.cos(boresightRad);
  const swirlCy = isHeadOnBroadside ? cy : cy + maxR * 0.56 * Math.sin(boresightRad);

  // Horizon line bounds kept neatly within SVG viewport
  const horizonX1 = Math.max(8, cx - maxR * (profile.originX < 0.32 ? 0.42 : 1.12));
  const horizonX2 = Math.min(data.width - 8, cx + maxR * 1.15);

  return (
    <div
      className={`ant-pattern-overlay${compact ? ' is-compact' : ''}${forceVisible ? ' is-forced' : ''}`}
      aria-hidden="true"
      data-antenna-pattern-overlay={profile.kind}
    >
      {/* Subtle radial dark scrim so the 50%-opacity radiation lobe pops over bright & dark photos alike */}
      <div className="ant-pattern-scrim" />

      <svg
        className="ant-pattern-svg"
        viewBox={`0 0 ${data.width} ${data.height}`}
        preserveAspectRatio="xMidYMid slice"
      >
        <defs>
          <radialGradient
            id={gradId}
            gradientUnits="userSpaceOnUse"
            cx={cx}
            cy={cy}
            r={maxR * 1.05}
          >
            <stop offset="0%" stopColor={pal.core} stopOpacity="0.62" />
            <stop offset="46%" stopColor={pal.mid} stopOpacity="0.50" />
            <stop offset="100%" stopColor={pal.edge} stopOpacity="0.44" />
          </radialGradient>

          <radialGradient
            id={coreGradId}
            gradientUnits="userSpaceOnUse"
            cx={cx}
            cy={cy}
            r={maxR * 0.78}
          >
            <stop offset="0%" stopColor="#ffffff" stopOpacity="0.46" />
            <stop offset="55%" stopColor={pal.core} stopOpacity="0.28" />
            <stop offset="100%" stopColor={pal.mid} stopOpacity="0.06" />
          </radialGradient>

          <filter id={glowId} x="-25%" y="-25%" width="150%" height="150%">
            <feGaussianBlur stdDeviation="2.6" result="blur" />
            <feMerge>
              <feMergeNode in="blur" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>

          <marker
            id={arrowId}
            viewBox="0 0 10 10"
            refX="7"
            refY="5"
            markerWidth="5.5"
            markerHeight="5.5"
            orient="auto"
          >
            <path d="M1,1.5 L8.5,5 L1,8.5 Z" fill={pal.accent} />
          </marker>

          <marker
            id={secArrowId}
            viewBox="0 0 10 10"
            refX="7"
            refY="5"
            markerWidth="5.5"
            markerHeight="5.5"
            orient="auto"
          >
            <path d="M1,1.5 L8.5,5 L1,8.5 Z" fill={profile.secondaryDotColor ?? '#7dd3fc'} />
          </marker>
        </defs>

        {/* Layer 1: Polar dB reference grid rings & crosshairs centered at the antenna's true phase center */}
        <g className="ant-pattern-grid">
          {data.gridRings.map((ring, idx) => (
            <circle
              key={`ring-${idx}`}
              cx={cx}
              cy={cy}
              r={ring.r}
              fill="none"
              stroke="rgba(226, 232, 240, 0.34)"
              strokeWidth={ring.dbLabel === '0 dB' || ring.dbLabel === '−20 dB' ? 0.85 : 0.7}
              strokeDasharray={ring.dbLabel === '0 dB' ? undefined : '3 3.5'}
            />
          ))}
          <line
            x1={cx - maxR * 1.06}
            y1={cy}
            x2={cx + maxR * 1.06}
            y2={cy}
            stroke="rgba(226, 232, 240, 0.24)"
            strokeWidth="0.7"
            strokeDasharray="2 3"
          />
          <line
            x1={cx}
            y1={cy - maxR * 1.06}
            x2={cx}
            y2={cy + maxR * 1.06}
            stroke="rgba(226, 232, 240, 0.24)"
            strokeWidth="0.7"
            strokeDasharray="2 3"
          />
          {!compact &&
            data.gridRings.map((ring, idx) =>
              ring.dbLabel ? (
                <text
                  key={`lbl-${idx}`}
                  x={Math.min(data.width - 30, cx + ring.r * 0.71 + 3)}
                  y={Math.max(14, cy - ring.r * 0.71 - 2)}
                  fill="rgba(241, 245, 249, 0.72)"
                  fontSize="7.6"
                  fontFamily="ui-monospace, SFMono-Regular, Menlo, monospace"
                >
                  {ring.dbLabel}
                </text>
              ) : null,
            )}

          {/* Optional ground-plane / sea-surface horizon line */}
          {profile.showGroundHorizon && (
            <line
              x1={horizonX1}
              y1={cy + 3}
              x2={horizonX2}
              y2={cy + 3}
              stroke="rgba(248, 250, 252, 0.62)"
              strokeWidth="1.2"
              strokeDasharray="6 3"
            />
          )}

          {/* Optional electronic scan-sector cone arc centered on the physical panel surface normal */}
          {data.scanSectorPath && (
            <path
              d={data.scanSectorPath}
              fill="none"
              stroke={pal.accent}
              strokeOpacity="0.64"
              strokeWidth="1.25"
              strokeDasharray="4 3"
            />
          )}
        </g>

        {/* Layer 2: Volumetric ~50%-translucent radiation lobes blooming from exact phase center */}
        <g
          className="ant-pattern-lobe-group"
          style={{ transformOrigin: `${cx}px ${cy}px` }}
        >
          {/* Animated subtle EM phase-front ripple */}
          <circle
            className="ant-pattern-wave"
            cx={cx}
            cy={cy}
            r={maxR * 0.82}
            fill="none"
            stroke={pal.stroke}
            strokeWidth="1.15"
          />

          {/* -3 dB HPBW soft sector wedge */}
          {data.hpbwWedgePath && (
            <path
              d={data.hpbwWedgePath}
              fill={pal.accent}
              fillOpacity="0.11"
              stroke={pal.accent}
              strokeOpacity="0.35"
              strokeWidth="0.75"
              strokeDasharray="2.5 2.5"
            />
          )}

          {/* Secondary beams / orthogonal cuts / companion antennas rendered beneath primary */}
          {underlayLobes.map((sec, i) => (
            <g key={`under-${i}`}>
              <path
                d={sec.path}
                fill={sec.fill}
                stroke={sec.stroke}
                strokeWidth="1.55"
                strokeOpacity="0.92"
                strokeDasharray={sec.dashed ? '4 3' : undefined}
              />
              {sec.corePath && (
                <path
                  d={sec.corePath}
                  fill="#ffffff"
                  fillOpacity="0.22"
                  stroke="none"
                />
              )}
              {sec.boresightEnd && (
                <line
                  x1={sec.cx ?? cx}
                  y1={sec.cy ?? cy}
                  x2={sec.boresightEnd.x}
                  y2={sec.boresightEnd.y}
                  stroke={sec.stroke}
                  strokeWidth="1.25"
                  strokeOpacity="0.88"
                  strokeDasharray="4 2.5"
                  markerEnd={`url(#${secArrowId})`}
                />
              )}
              {sec.cx !== undefined && sec.cy !== undefined && (
                <g>
                  <circle
                    cx={sec.cx}
                    cy={sec.cy}
                    r={sec.isOutOfPlane ? 6.5 : 4.2}
                    fill={sec.isOutOfPlane ? 'rgba(15, 23, 42, 0.48)' : sec.stroke}
                    fillOpacity={sec.isOutOfPlane ? 0.65 : 0.34}
                    stroke={sec.isOutOfPlane ? sec.stroke : 'none'}
                    strokeWidth={sec.isOutOfPlane ? 1.25 : 0}
                  />
                  <circle
                    cx={sec.cx}
                    cy={sec.cy}
                    r="2.2"
                    fill="#ffffff"
                    stroke={sec.stroke}
                    strokeWidth="0.95"
                  />
                </g>
              )}
              {!compact && sec.label && (
                <text
                  x={sec.labelPos?.x ?? (sec.cx !== undefined ? sec.cx + 10 : cx + 18)}
                  y={sec.labelPos?.y ?? (sec.cy !== undefined ? sec.cy - 11 : cy - 26)}
                  fill={sec.stroke}
                  stroke="rgba(8, 15, 29, 0.9)"
                  strokeWidth="3.2"
                  paintOrder="stroke"
                  fontSize="8.6"
                  fontWeight="700"
                  fontFamily="ui-monospace, SFMono-Regular, Menlo, monospace"
                >
                  {sec.label}
                </text>
              )}
            </g>
          ))}

          {/* Primary 50% translucent volumetric radiation pattern */}
          <path
            d={data.primaryPath}
            fill={`url(#${gradId})`}
            stroke={pal.stroke}
            strokeWidth="1.8"
            strokeOpacity="0.94"
            filter={`url(#${glowId})`}
          />

          {/* Inner -3 dB hot-core contour for spatial depth */}
          <path
            d={data.corePath}
            fill={`url(#${coreGradId})`}
            stroke="rgba(255, 255, 255, 0.44)"
            strokeWidth="0.75"
            strokeDasharray="2 2.5"
          />

          {/* 3D pseudo-volumetric latitude/meridian wireframe ribs */}
          {data.volumeRibPaths.map((rib, i) => (
            <path
              key={i}
              d={rib}
              fill="none"
              stroke="rgba(255, 255, 255, 0.56)"
              strokeWidth="0.95"
              strokeDasharray="3.5 2.5"
            />
          ))}

          {/* Overlay secondary beams rendered cleanly above primary (e.g. narrow RX beam inside wide TX fan) */}
          {overlayLobes.map((sec, i) => (
            <g key={`over-${i}`}>
              <path
                d={sec.path}
                fill={sec.fill}
                stroke={sec.stroke}
                strokeWidth="1.75"
                strokeOpacity="0.96"
                filter={`url(#${glowId})`}
                strokeDasharray={sec.dashed ? '4 3' : undefined}
              />
              {sec.corePath && (
                <path
                  d={sec.corePath}
                  fill="#ffffff"
                  fillOpacity="0.28"
                  stroke="none"
                />
              )}
              {sec.boresightEnd && (
                <line
                  x1={sec.cx ?? cx}
                  y1={sec.cy ?? cy}
                  x2={sec.boresightEnd.x}
                  y2={sec.boresightEnd.y}
                  stroke={sec.stroke}
                  strokeWidth="1.4"
                  strokeOpacity="0.94"
                  strokeDasharray="4 2.5"
                  markerEnd={`url(#${secArrowId})`}
                />
              )}
              {!compact && sec.label && (
                <text
                  x={sec.labelPos?.x ?? (sec.cx !== undefined ? sec.cx + 10 : cx + 18)}
                  y={sec.labelPos?.y ?? (sec.cy !== undefined ? sec.cy - 11 : cy - 26)}
                  fill={sec.stroke}
                  stroke="rgba(8, 15, 29, 0.92)"
                  strokeWidth="3.2"
                  paintOrder="stroke"
                  fontSize="8.8"
                  fontWeight="700"
                  fontFamily="ui-monospace, SFMono-Regular, Menlo, monospace"
                >
                  {sec.label}
                </text>
              )}
            </g>
          ))}

          {/* Optional RHCP / CP helical polarization swirl indicator */}
          {profile.showCpSwirl && (
            <g transform={`translate(${swirlCx.toFixed(1)}, ${swirlCy.toFixed(1)})`}>
              <ellipse
                cx="0"
                cy="0"
                rx={isHeadOnBroadside ? 16 : 13}
                ry={isHeadOnBroadside ? 16 : 8}
                transform={isHeadOnBroadside ? undefined : `rotate(${profile.boresightDeg + 90})`}
                fill="none"
                stroke={pal.accent}
                strokeWidth="1.25"
                strokeOpacity="0.82"
                strokeDasharray="3.5 2.5"
              />
            </g>
          )}

          {/* Boresight main-beam pointing arrow (in-plane or 3D forward MIMO) */}
          {showPrimaryArrow && (
            <line
              x1={cx}
              y1={cy}
              x2={data.boresightEnd.x}
              y2={data.boresightEnd.y}
              stroke={pal.accent}
              strokeWidth="1.25"
              strokeOpacity="0.86"
              strokeDasharray="4 2.5"
              markerEnd={`url(#${arrowId})`}
            />
          )}
          {showPrimaryArrow && profile.isBidirectional && (
            <line
              x1={cx}
              y1={cy}
              x2={oppX}
              y2={oppY}
              stroke={pal.accent}
              strokeWidth="1.1"
              strokeOpacity="0.74"
              strokeDasharray="4 2.5"
              markerEnd={`url(#${arrowId})`}
            />
          )}

          {/* Luminous phase-center / feed-point origin marker (uses ⊙ out-of-plane physics symbol for +z head-on apertures) */}
          {isHeadOnBroadside ? (
            <g>
              <circle
                cx={cx}
                cy={cy}
                r="7.2"
                fill="rgba(8, 15, 29, 0.48)"
                stroke={pal.accent}
                strokeWidth="1.35"
              />
              <circle cx={cx} cy={cy} r="2.5" fill="#ffffff" />
              {!compact && (
                <text
                  x={profile.primaryLabel ? cx : cx + 11}
                  y={profile.primaryLabel ? cy - maxR * 0.28 - 8 : cy - 11}
                  textAnchor={profile.primaryLabel ? 'middle' : 'start'}
                  fill={profile.primaryLabel ? pal.stroke : '#ffffff'}
                  stroke="rgba(8, 15, 29, 0.9)"
                  strokeWidth="3.2"
                  paintOrder="stroke"
                  fontSize="8.6"
                  fontWeight="700"
                  fontFamily="ui-monospace, SFMono-Regular, Menlo, monospace"
                >
                  {profile.primaryLabel ?? '+z 垂直纸面'}
                </text>
              )}
            </g>
          ) : (
            <g>
              <circle cx={cx} cy={cy} r="4.4" fill={pal.accent} fillOpacity="0.34" />
              <circle
                cx={cx}
                cy={cy}
                r="2.2"
                fill="#ffffff"
                stroke={pal.stroke}
                strokeWidth="1"
              />
              {!compact && profile.primaryLabel && (
                <text
                  x={cx + maxR * 0.54 * Math.cos(boresightRad + 0.44)}
                  y={cy + maxR * 0.54 * Math.sin(boresightRad + 0.44)}
                  fill={pal.stroke}
                  stroke="rgba(8, 15, 29, 0.9)"
                  strokeWidth="3.2"
                  paintOrder="stroke"
                  fontSize="8.6"
                  fontWeight="700"
                  fontFamily="ui-monospace, SFMono-Regular, Menlo, monospace"
                >
                  {profile.primaryLabel}
                </text>
              )}
            </g>
          )}
        </g>
      </svg>

      {/* Top-left subtle translucent badge (full plate & lightbox only; avoids top-right 放大 button) */}
      {!compact && (
        <div className="ant-pattern-top-tag">
          <span className="ant-pattern-dot" style={{ background: pal.dot }} />
          {profile.secondaryDotColor && (
            <span className="ant-pattern-dot" style={{ background: profile.secondaryDotColor }} />
          )}
          <span>
            {profile.topBadgeText ??
              (profile.secondaryDotColor ? '双波束远场方向图 · 收发分色' : '远场方向图 · 相位中心起射')}
          </span>
        </div>
      )}

      {/* Bottom-left micro-HUD telemetry readout */}
      <div className="ant-pattern-hud">
        <div className="ant-pattern-hud-title">
          <span className="ant-pattern-dot" style={{ background: pal.dot }} />
          {profile.secondaryDotColor && (
            <span className="ant-pattern-dot" style={{ background: profile.secondaryDotColor }} />
          )}
          <span>{profile.labelZh}</span>
        </div>
        <div className="ant-pattern-hud-metrics">
          <span>{profile.gainText}</span>
          <span className="ant-pattern-sep">·</span>
          <span>{profile.hpbwText}</span>
          {!compact && (
            <>
              <span className="ant-pattern-sep">·</span>
              <span>{profile.featureText}</span>
            </>
          )}
        </div>
      </div>
    </div>
  );
};
