import { memo, useEffect, useMemo, useRef, useState } from 'react';
import { Play, Pause, Database } from 'lucide-react';
import {
  slantGasEquivalent,
  specificCloud,
  specificRain,
  slantRainAttenuation,
} from '../../kernel/propAtmo/index';
import { MathProse } from '../RichText.tsx';
import { useElementVisible } from '../../hooks/useElementVisible.ts';

interface S0AtmoHeroProps {
  /** Allow switching 12/20/30 GHz (highlighted in 10.R recap and available on hero) */
  initialFreqGhz?: 12 | 20 | 30;
  showFreqSwitch?: boolean;
  onOpenProvenance?: () => void;
  compact?: boolean;
}

/**
 * S0 Hero Scene: A beam travelling from ground terminal through tropospheric water vapour,
 * cloud deck, rain cell (below 0°C isotherm), and thinning air to an orbiting LEO satellite.
 * Every attenuation segment is computed live by propAtmo/{gas,cloud,rain}.
 */
export const S0AtmoHero = memo(function S0AtmoHero({
  initialFreqGhz = 12,
  showFreqSwitch = true,
  onOpenProvenance,
  compact = false,
}: S0AtmoHeroProps) {
  const rootRef = useRef<HTMLDivElement | null>(null);
  const isVisible = useElementVisible(rootRef);
  const [freqGhz, setFreqGhz] = useState<12 | 20 | 30>(initialFreqGhz);
  const [elDeg, setElDeg] = useState<number>(40);
  const [playing, setPlaying] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    return !window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  });
  const [rainRateMmH, setRainRateMmH] = useState<number>(25);
  const elapsedRef = useRef<number>(0);

  useEffect(() => {
    if (!playing || !isVisible) return;
    let raf = 0;
    let last = performance.now();
    let lastCommit = last;
    const tick = (ts: number) => {
      const dt = Math.min(0.05, Math.max(0, (ts - last) / 1000));
      last = ts;
      elapsedRef.current += dt;
      if (ts - lastCommit >= 50) {
        lastCommit = ts;
        // Smooth oscillation between 25° and 85° elevation (period ~18 s) without jump on resume
        const nextEl = 55 + 30 * Math.sin(elapsedRef.current * 0.35 - 0.5);
        setElDeg(nextEl);
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [playing, isVisible]);

  // Live kernel computation along slant path
  const metrics = useMemo(() => {
    const sinEl = Math.sin((elDeg * Math.PI) / 180);
    // 1. Gaseous slant attenuation via ITU-R P.676 Annex 2 (standard atmosphere rho=7.5 g/m3)
    const gas = slantGasEquivalent(freqGhz, elDeg, 1013.25, 288.15, 7.5);
    // 2. Cloud layer attenuation via ITU-R P.840 (typical 1 km thick stratocumulus, LWC = 0.5 g/m3 at 0°C)
    const cloudSpec = specificCloud(freqGhz, 273.15, 0.5);
    const cloudSlantKm = 1.0 / sinEl;
    const cloudDb = cloudSpec.gammaC * cloudSlantKm;
    // 3. Rain cell attenuation via ITU-R P.618 effective path (using R_0.01=rainRateMmH at p=0.01% instant shower)
    const rainRes = slantRainAttenuation({
      fGhz: freqGhz,
      r001: Math.max(1, rainRateMmH),
      elDeg,
      latDeg: 31,
      hsKm: 0,
      h0Km: 4.5,
      pol: 'C',
      pList: [0.01],
    });
    const rainDb = rainRateMmH <= 0.1 ? 0 : rainRes.A001;
    const gammaR = specificRain(freqGhz, rainRateMmH, 'C', elDeg);

    const totalDb = gas.totalDb + cloudDb + rainDb;
    // Transmittance along segments for beam opacity ∝ 10^(-A(s)/10)
    const tAfterGasLow = Math.pow(10, -(gas.totalDb * 0.5) / 10);
    const tAfterRain = Math.pow(10, -(gas.totalDb * 0.6 + rainDb) / 10);
    const tAfterCloud = Math.pow(10, -(gas.totalDb * 0.8 + rainDb + cloudDb) / 10);
    const tTop = Math.pow(10, -totalDb / 10);

    return {
      gasDb: gas.totalDb,
      cloudDb,
      rainDb,
      totalDb,
      gammaR,
      hRKm: rainRes.hR,
      leKm: rainRes.LE,
      lsKm: rainRes.Ls,
      tAfterGasLow,
      tAfterRain,
      tAfterCloud,
      tTop,
    };
  }, [freqGhz, elDeg, rainRateMmH]);

  // SVG coordinate mapping
  const W = 740;
  const H = compact ? 280 : 320;
  const groundY = H - 36;
  const gx = 110;
  const gy = groundY - 6;
  const elRad = (elDeg * Math.PI) / 180;
  // Satellite arc centered around ground station with artistic altitude compression
  const beamLen = compact ? 235 : 265;
  const satX = gx + beamLen * Math.cos(elRad);
  const satY = gy - beamLen * Math.sin(elRad);

  // Layer Y heights (stylized atmospheric layers)
  const yIsotherm = groundY - 120; // 0°C isotherm (~4.5 km)
  const yCloudTop = groundY - 150;
  const yCloudBot = groundY - 108;
  const yVaporTop = groundY - 72;

  // Interpolate point along beam at given y
  const ptAtY = (targetY: number) => {
    const frac = Math.max(0, Math.min(1, (gy - targetY) / Math.max(1, gy - satY)));
    return { x: gx + (satX - gx) * frac, y: gy + (satY - gy) * frac };
  };

  const pVapor = ptAtY(yVaporTop);
  const pRainTop = ptAtY(yIsotherm);
  const pCloudTop = ptAtY(yCloudTop);

  // Opacity mapping: visibly fades as transmittance drops, kept ≥ 0.16 so path remains legible
  const op = (trans: number) => Math.max(0.16, Math.min(0.95, 0.18 + 0.8 * Math.pow(trans, 0.45)));

  // Scale bar segments (max visual cap scales cleanly)
  const barMax = Math.max(12, metrics.totalDb * 1.15);
  const gasPct = (metrics.gasDb / barMax) * 100;
  const cloudPct = (metrics.cloudDb / barMax) * 100;
  const rainPct = (metrics.rainDb / barMax) * 100;

  return (
    <MathProse>
    <div
      ref={rootRef}
      style={{
        background: 'var(--c-paper)',
        border: '1px solid var(--c-rule)',
        borderRadius: 12,
        overflow: 'hidden',
        boxShadow: 'var(--shadow-sm)',
      }}
    >
      {/* Top instrument header */}
      <div
        style={{
          padding: '10px 16px',
          borderBottom: '1px solid var(--c-rule)',
          background: 'var(--c-sunk)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 10,
          flexWrap: 'wrap',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <span className="tag">S0</span>
          <span style={{ fontSize: 13, fontWeight: 600, color: 'var(--c-ink)' }}>
            一束电磁波穿越对流层与云雨（实时路径积分计算）
          </span>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
          {showFreqSwitch && (
            <div style={{ display: 'inline-flex', gap: 4 }}>
              {([12, 20, 30] as const).map((f) => (
                <button
                  key={f}
                  type="button"
                  className={`ibtn sm${freqGhz === f ? ' active' : ''}`}
                  onClick={() => setFreqGhz(f)}
                >
                  {f} GHz {f === 12 ? '(Ku)' : '(Ka)'}
                </button>
              ))}
            </div>
          )}
          <button
            type="button"
            className="ibtn sm"
            onClick={() => setPlaying((p) => !p)}
            aria-label={playing ? '暂停卫星运动' : '播放卫星运动'}
          >
            {playing ? <Pause size={12} /> : <Play size={12} />}
            {playing ? '暂停' : '播放'}
          </button>
          {onOpenProvenance && (
            <button type="button" className="ibtn sm" onClick={onOpenProvenance}>
              <Database size={12} /> 数据来源
            </button>
          )}
        </div>
      </div>

      {/* Main split: SVG cross-section + Live 3-segment loss meter */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'minmax(0, 1fr) 236px',
          gap: 0,
        }}
        className="ch10-s0-grid"
      >
        <div style={{ position: 'relative', padding: '8px 8px 4px', background: 'var(--c-paper)' }}>
          <svg
            viewBox={`0 0 ${W} ${H}`}
            style={{ width: '100%', height: 'auto', display: 'block' }}
            role="img"
            aria-label="星地斜路径穿越水汽层、雨区、云层与零度层示意图"
          >
            <defs>
              <linearGradient id="ch10-atmo-grad" x1="0" y1="1" x2="0" y2="0">
                <stop offset="0%" stopColor="var(--c-medium-4)" stopOpacity="0.34" />
                <stop offset="45%" stopColor="var(--c-medium-4)" stopOpacity="0.14" />
                <stop offset="100%" stopColor="var(--c-medium-4)" stopOpacity="0.02" />
              </linearGradient>
              <pattern id="ch10-rain-hatch" width="10" height="10" patternUnits="userSpaceOnUse" patternTransform="rotate(22)">
                <line x1="0" y1="0" x2="0" y2="10" stroke="var(--c-medium-2)" strokeWidth="1.6" strokeOpacity="0.55" />
              </pattern>
            </defs>

            {/* Troposphere density gradient */}
            <rect x="0" y="0" width={W} height={groundY} fill="url(#ch10-atmo-grad)" />

            {/* Near-ground water vapour layer */}
            <rect
              x="0"
              y={yVaporTop}
              width={W}
              height={groundY - yVaporTop}
              fill="var(--c-beam)"
              fillOpacity="0.06"
            />
            <text x={W - 14} y={groundY - 12} textAnchor="end" fontSize="10.5" fill="var(--c-ink3)">
              近地面水汽层 (ρ = 7.5 g/m³)
            </text>

            {/* Rain cell block below 0°C isotherm */}
            {rainRateMmH > 0.5 && (
              <g>
                <rect
                  x={gx + 28}
                  y={yIsotherm}
                  width={260}
                  height={groundY - yIsotherm}
                  fill="url(#ch10-rain-hatch)"
                  stroke="var(--c-medium-2)"
                  strokeWidth="1"
                  strokeOpacity="0.45"
                  rx="4"
                />
                <text x={gx + 294} y={yIsotherm + 22} fontSize="11" fill="var(--c-phase)" fontWeight="600">
                  对流雨胞 (R = {rainRateMmH} mm/h)
                </text>
                <text x={gx + 294} y={yIsotherm + 37} fontSize="10.5" fill="var(--c-ink3)">
                  有效路径 L<tspan dy="2.5" fontSize="7.5">E</tspan><tspan dy="-2.5"> = {metrics.leKm.toFixed(2)} km (几何 {metrics.lsKm.toFixed(2)} km)</tspan>
                </text>
              </g>
            )}

            {/* Cloud deck around 0°C isotherm */}
            <path
              d={`M ${gx + 20} ${yCloudBot} Q ${gx + 65} ${yCloudTop - 16} ${gx + 135} ${yCloudTop} Q ${gx + 195} ${yCloudTop - 22} ${gx + 265} ${yCloudTop + 4} Q ${gx + 318} ${yCloudTop + 14} ${gx + 306} ${yCloudBot} Z`}
              fill="var(--c-ink3)"
              fillOpacity="0.16"
              stroke="var(--c-ink3)"
              strokeOpacity="0.35"
              strokeWidth="1"
            />
            <text x={gx + 320} y={yCloudTop + 14} fontSize="11" fill="var(--c-ink2)">
              云层 (M<tspan dy="2.5" fontSize="7.5">c</tspan><tspan dy="-2.5"> = 0.5 g/m³, 1 km)</tspan>
            </text>

            {/* 0°C Isotherm dashed line */}
            <line
              x1="0"
              y1={yIsotherm}
              x2={W}
              y2={yIsotherm}
              stroke="var(--c-geom)"
              strokeWidth="1.2"
              strokeDasharray="6 4"
            />
            <text x={W - 14} y={yIsotherm - 6} textAnchor="end" fontSize="10.5" fill="var(--c-geom)" fontWeight="600">
              零度层 h₀ = 4.5 km（上方为冰晶，雨顶 h<tspan dy="2.5" fontSize="7.5">R</tspan><tspan dy="-2.5"> = {metrics.hRKm.toFixed(2)} km）</tspan>
            </text>

            {/* Upper atmosphere / orbital arc */}
            <path
              d={`M ${gx + beamLen * Math.cos((25 * Math.PI) / 180)} ${gy - beamLen * Math.sin((25 * Math.PI) / 180)} A ${beamLen} ${beamLen} 0 0 0 ${gx + beamLen * Math.cos((88 * Math.PI) / 180)} ${gy - beamLen * Math.sin((88 * Math.PI) / 180)}`}
              fill="none"
              stroke="var(--c-rule)"
              strokeWidth="1.2"
              strokeDasharray="4 4"
            />
            <text x={W - 180} y="24" fontSize="11" fill="var(--c-ink3)">
              LEO 卫星轨道弧（仰角 25°–85°）
            </text>

            {/* Segmented RF beam with opacity proportional to transmittance 10^(-A(s)/10) */}
            <g strokeLinecap="round">
              {/* Segment 1: Ground to water vapour top */}
              <line
                x1={gx}
                y1={gy}
                x2={pVapor.x}
                y2={pVapor.y}
                stroke="var(--c-beam)"
                strokeWidth="6"
                strokeOpacity={op(metrics.tAfterGasLow)}
              />
              {/* Segment 2: Water vapour to rain top */}
              <line
                x1={pVapor.x}
                y1={pVapor.y}
                x2={pRainTop.x}
                y2={pRainTop.y}
                stroke="var(--c-phase)"
                strokeWidth="6"
                strokeOpacity={op(metrics.tAfterRain)}
              />
              {/* Segment 3: Rain top through cloud */}
              <line
                x1={pRainTop.x}
                y1={pRainTop.y}
                x2={pCloudTop.x}
                y2={pCloudTop.y}
                stroke="var(--c-approx)"
                strokeWidth="5.5"
                strokeOpacity={op(metrics.tAfterCloud)}
              />
              {/* Segment 4: Upper air to satellite */}
              <line
                x1={pCloudTop.x}
                y1={pCloudTop.y}
                x2={satX}
                y2={satY}
                stroke="var(--c-beam)"
                strokeWidth="5"
                strokeOpacity={op(metrics.tTop)}
              />
              {/* Crisp centerline */}
              <line
                x1={gx}
                y1={gy}
                x2={satX}
                y2={satY}
                stroke="var(--c-beam)"
                strokeWidth="1.3"
                strokeDasharray="4 3"
                strokeOpacity="0.65"
              />
            </g>

            {/* Elevation angle arc */}
            <path
              d={`M ${gx + 42} ${gy} A 42 42 0 0 0 ${gx + 42 * Math.cos(elRad)} ${gy - 42 * Math.sin(elRad)}`}
              fill="none"
              stroke="var(--c-geom)"
              strokeWidth="1.5"
            />
            <text x={gx + 48} y={gy - 10} fontSize="11.5" fill="var(--c-geom)" fontWeight="600" className="num">
              θ<tspan dy="2.5" fontSize="8">e</tspan><tspan dy="-2.5"> = {elDeg.toFixed(1)}°</tspan>
            </text>

            {/* Ground surface & flat-panel terminal */}
            <rect x="0" y={groundY} width={W} height={H - groundY} fill="var(--c-sunk)" />
            <line x1="0" y1={groundY} x2={W} y2={groundY} stroke="var(--c-ink3)" strokeWidth="1.5" />
            <g transform={`translate(${gx}, ${groundY})`}>
              <rect x="-18" y="-8" width="36" height="6" rx="2" fill="var(--c-ink)" />
              <line x1="0" y1="-2" x2="0" y2="8" stroke="var(--c-ink)" strokeWidth="2.5" />
              <text x="0" y="24" textAnchor="middle" fontSize="11" fill="var(--c-ink2)" fontWeight="600">
                地面终端 (12/20/30 GHz)
              </text>
            </g>

            {/* Moving LEO satellite */}
            <g transform={`translate(${satX}, ${satY})`}>
              <rect x="-24" y="-5" width="16" height="10" fill="var(--c-beam)" fillOpacity="0.8" stroke="var(--c-ink)" strokeWidth="1" />
              <rect x="8" y="-5" width="16" height="10" fill="var(--c-beam)" fillOpacity="0.8" stroke="var(--c-ink)" strokeWidth="1" />
              <rect x="-8" y="-7" width="16" height="14" rx="2" fill="var(--c-paper)" stroke="var(--c-ink)" strokeWidth="1.5" />
              <text x="28" y="4" fontSize="11" fill="var(--c-ink)" fontWeight="600">
                LEO 卫星
              </text>
            </g>
          </svg>
        </div>

        {/* Right live 3-segment attenuation readout column */}
        <div
          style={{
            borderLeft: '1px solid var(--c-rule)',
            padding: '14px 16px',
            background: 'var(--c-sunk)',
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'space-between',
            gap: 12,
            lineHeight: 1.45,
          }}
        >
          <div>
            <div style={{ fontSize: 11.5, color: 'var(--c-ink3)', lineHeight: 1.4 }}>
              斜路径实时总衰减 ({freqGhz} GHz, θₑ = {elDeg.toFixed(1)}°)
            </div>
            <div className="num" style={{ fontSize: 26, fontWeight: 700, color: 'var(--c-amp)', lineHeight: 1.2, marginTop: 4 }}>
              {metrics.totalDb.toFixed(2)} <span style={{ fontSize: 13, fontWeight: 500 }}>dB</span>
            </div>
            <div style={{ fontSize: 11, color: 'var(--c-ink3)', marginTop: 3, lineHeight: 1.4 }}>
              透过率 {(metrics.tTop * 100).toFixed(metrics.tTop < 0.01 ? 3 : 1)}% · 示意阵雨 R₀.₀₁ = {rainRateMmH} mm/h (p = 0.01%)
            </div>

            {/* 3-segment stacked bar */}
            <div
              style={{
                marginTop: 12,
                height: 16,
                borderRadius: 4,
                background: 'var(--c-paper)',
                border: '1px solid var(--c-rule)',
                display: 'flex',
                overflow: 'hidden',
              }}
              title="气体 / 云 / 雨三段累计衰减"
            >
              <div style={{ width: `${Math.max(2, gasPct)}%`, background: 'var(--c-efield)', transition: 'width 120ms' }} />
              <div style={{ width: `${Math.max(1, cloudPct)}%`, background: 'var(--c-approx)', transition: 'width 120ms' }} />
              <div style={{ width: `${rainPct}%`, background: 'var(--c-phase)', transition: 'width 120ms' }} />
            </div>

            {/* Segment breakdown */}
            <div style={{ marginTop: 10, display: 'flex', flexDirection: 'column', gap: 6, fontSize: 12 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, color: 'var(--c-ink2)' }}>
                  <span style={{ width: 9, height: 9, borderRadius: 2, background: 'var(--c-efield)' }} />
                  晴空气体 (P.676)
                </span>
                <strong className="num">{metrics.gasDb.toFixed(2)} dB</strong>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, color: 'var(--c-ink2)' }}>
                  <span style={{ width: 9, height: 9, borderRadius: 2, background: 'var(--c-approx)' }} />
                  云层液水 (P.840)
                </span>
                <strong className="num">{metrics.cloudDb.toFixed(2)} dB</strong>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, color: 'var(--c-ink2)' }}>
                  <span style={{ width: 9, height: 9, borderRadius: 2, background: 'var(--c-phase)' }} />
                  阵雨衰减 (P.618)
                </span>
                <strong className="num">{metrics.rainDb.toFixed(2)} dB</strong>
              </div>
            </div>
          </div>

          {/* Interactive controls on hero */}
          <div style={{ borderTop: '1px solid var(--c-rule)', paddingTop: 10, display: 'flex', flexDirection: 'column', gap: 8 }}>
            <label style={{ fontSize: 11.5, color: 'var(--c-ink2)', display: 'flex', flexDirection: 'column', gap: 3 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                <span>手动仰角 θₑ</span>
                <span className="num">{elDeg.toFixed(1)}°</span>
              </div>
              <input
                type="range"
                min={25}
                max={90}
                step={0.5}
                value={elDeg}
                onChange={(e) => {
                  setPlaying(false);
                  setElDeg(Number(e.target.value));
                }}
              />
            </label>
            <label style={{ fontSize: 11.5, color: 'var(--c-ink2)', display: 'flex', flexDirection: 'column', gap: 3 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                <span>阵雨强度 R (示意预设)</span>
                <span className="num">{rainRateMmH} mm/h</span>
              </div>
              <input
                type="range"
                min={0}
                max={60}
                step={5}
                value={rainRateMmH}
                onChange={(e) => setRainRateMmH(Number(e.target.value))}
              />
            </label>
          </div>
        </div>
      </div>
    </div>
      </MathProse>
  );
});
