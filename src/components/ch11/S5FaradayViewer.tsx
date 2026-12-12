import { memo, useEffect, useMemo, useRef, useState } from 'react';
import { Radio, AlertTriangle } from 'lucide-react';
import {
  ChapmanLayerParams,
  DEFAULT_NOON_LAYERS,
  PolType,
  faradayPlf,
  faradayProfileIntegral,
} from '../../kernel/propIono/index.ts';
import type { Ch11BudgetEntry } from './Ch11IonoBudgetDrawer.tsx';
import { MathProse } from '../RichText.tsx';

interface S5FaradayViewerProps {
  globalLayers: ChapmanLayerParams[];
  globalChiDeg: number;
  externalPreset?: {
    freqMhz?: number;
    tecTecu?: number;
    bLMicroT?: number;
    txPol?: PolType;
    rxPol?: PolType;
    showHelices?: boolean;
    seq?: number;
  } | null;
  onWriteBudget: (entry: Ch11BudgetEntry) => void;
}

const FREQ_PRESETS = [
  { f: 137, label: '137 MHz 气象星' },
  { f: 435, label: '435 MHz 立方星' },
  { f: 1575.42, label: '1575 MHz L1' },
  { f: 4000, label: '4 GHz C波段' },
  { f: 12000, label: '12 GHz Ku' },
];

export const S5FaradayViewer = memo(function S5FaradayViewer({
  globalLayers,
  globalChiDeg,
  externalPreset,
  onWriteBudget,
}: S5FaradayViewerProps) {
  const [freqMhz, setFreqMhz] = useState(435);
  const [tecMode, setTecMode] = useState<'direct' | 'global'>('direct');
  const [directTec, setDirectTec] = useState(50);
  const [b0MicroT, setB0MicroT] = useState(50);
  const [thetaBDeg, setThetaBDeg] = useState(36.87); // 50 * cos(36.87°) = 40.0 uT
  const [elevDeg, setElevDeg] = useState(90);
  const [txPol, setTxPol] = useState<PolType>('linear');
  const [rxPol, setRxPol] = useState<PolType>('linear');
  const [rxAngleDeg, setRxAngleDeg] = useState(0);
  const [showHelices, setShowHelices] = useState(false);
  const [budgetSaved, setBudgetSaved] = useState(false);

  // Interactive 3D orbit camera state (drag on 3D view to rotate)
  const [yawDeg, setYawDeg] = useState(28);
  const [pitchDeg, setPitchDeg] = useState(18);
  const dragRef = useRef<{ x: number; y: number; yaw: number; pitch: number } | null>(null);

  useEffect(() => {
    if (!externalPreset) return;
    if (externalPreset.freqMhz !== undefined) setFreqMhz(externalPreset.freqMhz);
    if (externalPreset.tecTecu !== undefined) {
      setTecMode('direct');
      setDirectTec(externalPreset.tecTecu);
    }
    if (externalPreset.bLMicroT !== undefined) {
      const ratio = Math.max(0, Math.min(1, externalPreset.bLMicroT / b0MicroT));
      setThetaBDeg((Math.acos(ratio) * 180) / Math.PI);
    }
    if (externalPreset.txPol !== undefined) setTxPol(externalPreset.txPol);
    if (externalPreset.rxPol !== undefined) setRxPol(externalPreset.rxPol);
    if (externalPreset.showHelices !== undefined) setShowHelices(externalPreset.showHelices);
  }, [externalPreset, b0MicroT]);

  const bLMicroT = b0MicroT * Math.cos((thetaBDeg * Math.PI) / 180);
  const qlInvalid = thetaBDeg > 80; // A7 warning threshold

  // IRON RULE #5: Real >= 400-step path integral over active Chapman profile
  const activeLayers = tecMode === 'global' ? globalLayers : DEFAULT_NOON_LAYERS;
  const activeChi = tecMode === 'global' ? globalChiDeg : 0;
  const activeOverrideTec = tecMode === 'direct' ? directTec : null;

  const integral = useMemo(
    () =>
      faradayProfileIntegral({
        freqMhz,
        layers: activeLayers,
        chiDeg: activeChi,
        overrideStecTecu: activeOverrideTec,
        bLMicroT,
        elevDeg,
        hTopKm: 1000,
        steps: 480,
      }),
    [freqMhz, activeLayers, activeChi, activeOverrideTec, bLMicroT, elevDeg],
  );

  const plfInfo = useMemo(
    () => faradayPlf(integral.omegaDeg, txPol, rxPol, 0, rxAngleDeg),
    [integral.omegaDeg, txPol, rxPol, rxAngleDeg],
  );

  // TEC ±20% mismatch swing
  const swingRange = useMemo(() => {
    if (txPol !== 'linear' || rxPol !== 'linear') {
      return { minDb: plfInfo.plfDb, maxDb: plfInfo.plfDb };
    }
    let minDb = Infinity;
    let maxDb = 0;
    for (let k = -20; k <= 20; k += 2) {
      const om = integral.omegaDeg * (1 + k / 100);
      const db = faradayPlf(om, 'linear', 'linear', 0, rxAngleDeg).plfDb;
      if (db < minDb) minDb = db;
      if (db > maxDb) maxDb = db;
    }
    return { minDb, maxDb };
  }, [integral.omegaDeg, txPol, rxPol, rxAngleDeg, plfInfo.plfDb]);

  // 3D perspective projection for the 60-vector twisted E-field ribbon
  const proj3d = useMemo(() => {
    const yaw = (yawDeg * Math.PI) / 180;
    const pitch = (pitchDeg * Math.PI) / 180;
    const cy = Math.cos(yaw);
    const sy = Math.sin(yaw);
    const cp = Math.cos(pitch);
    const sp = Math.sin(pitch);

    const project = (x: number, y: number, z: number) => {
      // x, y in transverse polarization plane; z in [-1, 1] along vertical path (satellite top -> ground bottom)
      const xr = x * cy - y * sy;
      const yr = x * sy + y * cy;
      const zp = z * cp - yr * sp;
      const depth = 3.4 + (z * sp + yr * cp);
      const scale = 220 / Math.max(1.2, depth);
      return {
        sx: 250 + xr * scale * 2.1,
        sy: 196 - zp * scale * 2.15,
        depth,
      };
    };

    // Resample 60 vectors from the 480-step integrated samples
    const N = 60;
    const vectors: Array<{
      hKm: number;
      omegaRad: number;
      base: { sx: number; sy: number };
      tip: { sx: number; sy: number };
      negTip: { sx: number; sy: number };
      hlTip: { sx: number; sy: number };
      hrTip: { sx: number; sy: number };
      neNorm: number;
    }> = [];

    const maxNe = Math.max(1, ...integral.samples.map((s) => s.neM3));
    for (let i = 0; i < N; i++) {
      const t = i / (N - 1); // 0 = satellite (1000 km), 1 = ground (0 km)
      const sIdx = Math.min(integral.samples.length - 1, Math.round(t * (integral.samples.length - 1)));
      const smp = integral.samples[sIdx];
      const z = 1 - 2 * t; // +1 top -> -1 bottom
      const ang = smp.omegaRad;
      const R = 0.48;

      const base = project(0, 0, z);
      const tip = project(R * Math.cos(ang), R * Math.sin(ang), z);
      const negTip = project(-R * Math.cos(ang), -R * Math.sin(ang), z);

      // O & X counter-rotating circular helices (carrier wave + ±Omega phase shift)
      const carrier = t * 8 * Math.PI;
      const hlTip = project(0.32 * Math.cos(carrier + ang), 0.32 * Math.sin(carrier + ang), z);
      const hrTip = project(0.32 * Math.cos(-carrier + ang), 0.32 * Math.sin(-carrier + ang), z);

      vectors.push({
        hKm: smp.hKm,
        omegaRad: ang,
        base,
        tip,
        negTip,
        hlTip,
        hrTip,
        neNorm: smp.neM3 / maxNe,
      });
    }

    const ribbonTipPath = `M${vectors.map((v) => `${v.tip.sx.toFixed(1)},${v.tip.sy.toFixed(1)}`).join(' L')}`;
    const ribbonNegPath = `M${vectors.map((v) => `${v.negTip.sx.toFixed(1)},${v.negTip.sy.toFixed(1)}`).join(' L')}`;
    const hlPath = `M${vectors.map((v) => `${v.hlTip.sx.toFixed(1)},${v.hlTip.sy.toFixed(1)}`).join(' L')}`;
    const hrPath = `M${vectors.map((v) => `${v.hrTip.sx.toFixed(1)},${v.hrTip.sy.toFixed(1)}`).join(' L')}`;
    const topPt = project(0, 0, 1);
    const botPt = project(0, 0, -1);

    return { vectors, ribbonTipPath, ribbonNegPath, hlPath, hrPath, topPt, botPt };
  }, [integral.samples, yawDeg, pitchDeg]);

  // Cumulative Omega(h) vs Altitude SVG curve
  const cumCurve = useMemo(() => {
    const maxOm = Math.max(10, Math.abs(integral.omegaDeg));
    const mapX = (om: number) => 42 + (Math.abs(om) / maxOm) * 238;
    const mapY = (h: number) => 152 - (h / 1000) * 126;
    const pts = integral.samples.map((s) => `${mapX(s.omegaDeg).toFixed(1)},${mapY(s.hKm).toFixed(1)}`);
    return { path: `M${pts.join(' L')}`, maxOm, mapY };
  }, [integral]);

  // Logarithmic frequency slider helper (50 MHz .. 15000 MHz)
  const logMin = Math.log10(50);
  const logMax = Math.log10(15000);
  const freqSliderVal = Math.log10(Math.max(50, Math.min(15000, freqMhz)));

  const incidentAngleRad = (integral.omegaDeg * Math.PI) / 180;
  const rxAngleRad = (rxAngleDeg * Math.PI) / 180;

  return (
    <MathProse>
    <div className="sbx" id="sandbox-S5">
      <div className="sbx-h">
        <span className="tag-badge">S5 · 法拉第旋转极化演化器（480步路径积分）</span>
        <span className="tag-badge warn">模型剖面</span>
        <span style={{ flex: 1 }} />
        <button
          type="button"
          className="ibtn sm pri"
          onClick={() => {
            onWriteBudget({
              source: 'ch11.S5',
              part: 'faraday',
              label: `法拉第极化失配（${txPol}→${rxPol}）`,
              lossDb: Math.min(40, plfInfo.plfDb),
              freqMhz,
              note: `STEC=${integral.stecTecu.toFixed(1)} TECU，B_L=${bLMicroT.toFixed(1)} μT，Ω=${integral.omegaDeg.toFixed(1)}° (${integral.turns.toFixed(2)} 圈)`,
            });
            setBudgetSaved(true);
            setTimeout(() => setBudgetSaved(false), 1800);
          }}
        >
          <Radio size={12} />
          {budgetSaved ? '已写入链路预算 ✓' : '写入链路预算 (iono)'}
        </button>
      </div>

      {/* Controls */}
      <div style={{ padding: '10px 14px', borderBottom: '1px solid var(--c-rule)', display: 'grid', gap: 10 }}>
        <div className="row" style={{ gap: 6, flexWrap: 'wrap' }}>
          <span style={{ fontSize: 12, color: 'var(--c-ink2)' }}>典型频点：</span>
          {FREQ_PRESETS.map((p) => (
            <button
              key={p.f}
              type="button"
              className={`ibtn sm${Math.abs(freqMhz - p.f) < 1 ? ' pri' : ''}`}
              onClick={() => setFreqMhz(p.f)}
            >
              {p.label}
            </button>
          ))}
          <span style={{ flex: 1 }} />
          <label style={{ display: 'inline-flex', alignItems: 'center', gap: 5, fontSize: 12, cursor: 'pointer' }}>
            <input type="checkbox" checked={showHelices} onChange={(e) => setShowHelices(e.target.checked)} />
            <span>叠加左/右双螺旋（O/X 分量）</span>
          </label>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(175px, 1fr))', gap: 10 }}>
          <label className="sl" data-tok="phase">
            <span className="lb">
              <span>载波频率 f（对数）</span>
              <b className="num">{freqMhz >= 1000 ? `${(freqMhz / 1000).toFixed(2)} GHz` : `${freqMhz.toFixed(0)} MHz`}</b>
            </span>
            <input
              type="range"
              min={logMin}
              max={logMax}
              step={0.005}
              value={freqSliderVal}
              onChange={(e) => setFreqMhz(Math.pow(10, parseFloat(e.target.value)))}
            />
          </label>

          <label className="sl">
            <span className="lb">
              <span>路径 TEC（{tecMode === 'direct' ? '查普曼形状' : '全局剖面'}）</span>
              <b className="num">{integral.stecTecu.toFixed(1)} TECU</b>
            </span>
            <input
              type="range"
              min={5}
              max={150}
              step={1}
              value={tecMode === 'direct' ? directTec : Math.round(integral.stecTecu)}
              onChange={(e) => {
                setTecMode('direct');
                setDirectTec(parseFloat(e.target.value));
              }}
            />
          </label>

          <label className="sl" data-tok="hfield">
            <span className="lb">
              <span>磁场夹角 θ_B（B₀={b0MicroT} μT）</span>
              <b className="num">{thetaBDeg.toFixed(0)}° → B_L={bLMicroT.toFixed(1)} μT</b>
            </span>
            <input type="range" min={0} max={90} step={1} value={thetaBDeg} onChange={(e) => setThetaBDeg(parseFloat(e.target.value))} />
          </label>

          <label className="sl">
            <span className="lb">
              <span>卫星仰角 θ_e</span>
              <b className="num">{elevDeg}°</b>
            </span>
            <input type="range" min={15} max={90} step={5} value={elevDeg} onChange={(e) => setElevDeg(parseInt(e.target.value, 10))} />
          </label>
        </div>
      </div>

      {/* Main 60% / 40% Stage */}
      <div className="ch11-s5-grid" style={{ padding: 14 }}>
        {/* Left 60%: Interactive 3D Twisted 60-Vector E-Field Ribbon */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: 12, color: 'var(--c-ink2)' }}>
            <span>三维极化演化带（拖拽旋转视角 · 60 个实算电场矢量）</span>
            <div className="seg">
              <button type="button" aria-pressed={tecMode === 'direct'} onClick={() => setTecMode('direct')}>直接 TEC</button>
              <button type="button" aria-pressed={tecMode === 'global'} onClick={() => setTecMode('global')}>全局剖面</button>
            </div>
          </div>

          <svg
            viewBox="0 0 500 392"
            style={{
              width: '100%',
              height: 'auto',
              background: 'var(--c-sunk)',
              borderRadius: 8,
              border: '1px solid var(--c-rule)',
              cursor: 'grab',
              userSelect: 'none',
            }}
            onPointerDown={(e) => {
              e.currentTarget.setPointerCapture(e.pointerId);
              dragRef.current = { x: e.clientX, y: e.clientY, yaw: yawDeg, pitch: pitchDeg };
            }}
            onPointerMove={(e) => {
              if (!dragRef.current) return;
              const dx = e.clientX - dragRef.current.x;
              const dy = e.clientY - dragRef.current.y;
              setYawDeg(dragRef.current.yaw + dx * 0.45);
              setPitchDeg(Math.max(-35, Math.min(48, dragRef.current.pitch + dy * 0.35)));
            }}
            onPointerUp={() => {
              dragRef.current = null;
            }}
            role="img"
            aria-label="电离层法拉第旋转三维电场矢量扭转带动画"
          >
            {/* Ionosphere glowing band around F2 region (200..450 km -> middle-lower half) */}
            <rect x={28} y={182} width={444} height={110} rx={12} fill="var(--c-medium-3)" fillOpacity={0.14} />
            <text x={464} y={200} textAnchor="end" fontSize={10.5} fill="var(--c-ink3)" fontFamily="var(--f-mono)">
              F2 密集区 (~300 km) 旋转最快
            </text>

            {/* Propagation axis from Satellite (top) to Ground (bottom) */}
            <line
              x1={proj3d.topPt.sx}
              y1={proj3d.topPt.sy}
              x2={proj3d.botPt.sx}
              y2={proj3d.botPt.sy}
              stroke="var(--c-rule2)"
              strokeWidth={1.6}
              strokeDasharray="4 4"
            />

            {/* Optional dual O/X counter-rotating circular helices */}
            {showHelices && (
              <g opacity={0.8}>
                <path d={proj3d.hlPath} fill="none" stroke="var(--c-beam)" strokeWidth={1.5} />
                <path d={proj3d.hrPath} fill="none" stroke="var(--c-phase)" strokeWidth={1.5} />
              </g>
            )}

            {/* Ribbon translucent quads + 60 E-field vectors */}
            {txPol === 'linear' ? (
              <g>
                {proj3d.vectors.slice(0, -1).map((v, i) => {
                  const vn = proj3d.vectors[i + 1];
                  return (
                    <polygon
                      key={`q-${i}`}
                      points={`${v.tip.sx.toFixed(1)},${v.tip.sy.toFixed(1)} ${vn.tip.sx.toFixed(1)},${vn.tip.sy.toFixed(1)} ${vn.negTip.sx.toFixed(1)},${vn.negTip.sy.toFixed(1)} ${v.negTip.sx.toFixed(1)},${v.negTip.sy.toFixed(1)}`}
                      fill="var(--c-efield)"
                      fillOpacity={0.07 + v.neNorm * 0.14}
                    />
                  );
                })}
                <path d={proj3d.ribbonTipPath} fill="none" stroke="var(--c-efield)" strokeWidth={1.8} />
                <path d={proj3d.ribbonNegPath} fill="none" stroke="var(--c-efield)" strokeWidth={1.1} strokeOpacity={0.5} />
                {proj3d.vectors.map((v, i) => (
                  <line
                    key={`v-${i}`}
                    x1={v.base.sx}
                    y1={v.base.sy}
                    x2={v.tip.sx}
                    y2={v.tip.sy}
                    stroke="var(--c-efield)"
                    strokeWidth={i % 4 === 0 ? 1.8 : 1.0}
                    strokeOpacity={i % 4 === 0 ? 0.95 : 0.48}
                  />
                ))}
              </g>
            ) : (
              /* Circular polarization transmission: helix maintains constant circular handedness */
              <g>
                <path
                  d={txPol === 'rhcp' ? proj3d.hrPath : proj3d.hlPath}
                  fill="none"
                  stroke={txPol === 'rhcp' ? 'var(--c-beam)' : 'var(--c-phase)'}
                  strokeWidth={2.4}
                />
                {proj3d.vectors.filter((_, i) => i % 2 === 0).map((v, i) => {
                  const tip = txPol === 'rhcp' ? v.hrTip : v.hlTip;
                  return (
                    <line
                      key={`c-${i}`}
                      x1={v.base.sx}
                      y1={v.base.sy}
                      x2={tip.sx}
                      y2={tip.sy}
                      stroke={txPol === 'rhcp' ? 'var(--c-beam)' : 'var(--c-phase)'}
                      strokeWidth={1.3}
                      strokeOpacity={0.75}
                    />
                  );
                })}
              </g>
            )}

            {/* Satellite top & Ground bottom labels */}
            <circle cx={proj3d.topPt.sx} cy={proj3d.topPt.sy} r={5} fill="var(--c-beam)" />
            <text x={proj3d.topPt.sx + 10} y={proj3d.topPt.sy + 4} fontSize={11} fontWeight={600} fill="var(--c-ink)" fontFamily="var(--f-mono)">
              卫星 (1000 km · Ω = 0°)
            </text>
            <circle cx={proj3d.botPt.sx} cy={proj3d.botPt.sy} r={5} fill="var(--c-ok)" />
            <text x={proj3d.botPt.sx + 10} y={proj3d.botPt.sy + 4} fontSize={11} fontWeight={600} fill="var(--c-ink)" fontFamily="var(--f-mono)">
              地面 (0 km · Ω = {integral.omegaDeg.toFixed(1)}° / {integral.turns.toFixed(2)} 圈)
            </text>
          </svg>

          {qlInvalid && (
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '8px 10px', borderRadius: 6, background: 'color-mix(in srgb, var(--c-warn) 12%, var(--c-panel))', border: '1px solid var(--c-warn)', fontSize: 12, color: 'var(--c-warn)' }}>
              <AlertTriangle size={15} />
              <span>A7 警告：θ_B = {thetaBDeg.toFixed(0)}° &gt; 80°（接近垂直于地磁场），准纵向近似（QL）不再适用，右侧读数已灰显。</span>
            </div>
          )}
        </div>

        {/* Right 40%: Cumulative Rotation Curve + Receiver Polarization Dial & Readouts */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 10, opacity: qlInvalid ? 0.52 : 1 }}>
          {/* Top-right: Cumulative Omega(h) vs Altitude */}
          <div style={{ background: 'var(--c-sunk)', borderRadius: 8, padding: 8, border: '1px solid var(--c-rule)' }}>
            <div style={{ fontSize: 11.5, fontWeight: 600, color: 'var(--c-ink2)', marginBottom: 4 }}>
              累积旋转角 Ω(h) 随下行高度演化（480 步数值积分）
            </div>
            <svg viewBox="0 0 300 170" style={{ width: '100%', height: 'auto' }}>
              <line x1={42} y1={152} x2={282} y2={152} stroke="var(--c-ink3)" />
              <line x1={42} y1={24} x2={42} y2={152} stroke="var(--c-ink3)" />
              {[0, 300, 600, 1000].map((h) => {
                const y = cumCurve.mapY(h);
                return (
                  <g key={h}>
                    <line x1={42} y1={y} x2={282} y2={y} stroke="var(--c-rule)" strokeDasharray="2 3" />
                    <text x={38} y={y + 3} textAnchor="end" fontSize={9.5} fill="var(--c-ink3)" fontFamily="var(--f-mono)">{h}</text>
                  </g>
                );
              })}
              <path d={cumCurve.path} fill="none" stroke="var(--c-efield)" strokeWidth={2.3} />
              <text x={280} y={146} textAnchor="end" fontSize={10} fill="var(--c-efield)" fontFamily="var(--f-mono)">
                总计 {integral.omegaDeg.toFixed(1)}°
              </text>
              <text x={162} y={166} textAnchor="middle" fontSize={9.5} fill="var(--c-ink3)" fontFamily="var(--f-mono)">
                累积旋转角 Ω (°)
              </text>
            </svg>
          </div>

          {/* Bottom-right: Receiver Polarization Dial + Remedies */}
          <div style={{ background: 'var(--c-sunk)', borderRadius: 8, padding: 10, border: '1px solid var(--c-rule)', display: 'grid', gap: 8 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
              <svg width={108} height={108} viewBox="-54 -54 108 108" style={{ flex: 'none', background: 'var(--c-panel)', borderRadius: '50%', border: '1px solid var(--c-rule)' }}>
                <circle cx={0} cy={0} r={42} fill="none" stroke="var(--c-rule2)" strokeDasharray="3 3" />
                <line x1={-46} y1={0} x2={46} y2={0} stroke="var(--c-rule)" />
                <line x1={0} y1={-46} x2={0} y2={46} stroke="var(--c-rule)" />
                {/* RX antenna reference axis */}
                {rxPol === 'linear' ? (
                  <line
                    x1={-40 * Math.sin(rxAngleRad)}
                    y1={40 * Math.cos(rxAngleRad)}
                    x2={40 * Math.sin(rxAngleRad)}
                    y2={-40 * Math.cos(rxAngleRad)}
                    stroke="var(--c-beam)"
                    strokeWidth={2.2}
                    strokeDasharray="4 2"
                  />
                ) : (
                  <circle cx={0} cy={0} r={32} fill="none" stroke="var(--c-beam)" strokeWidth={2} strokeDasharray="4 2" />
                )}
                {/* Incident rotated E-field */}
                {txPol === 'linear' ? (
                  <line
                    x1={-42 * Math.sin(incidentAngleRad)}
                    y1={42 * Math.cos(incidentAngleRad)}
                    x2={42 * Math.sin(incidentAngleRad)}
                    y2={-42 * Math.cos(incidentAngleRad)}
                    stroke="var(--c-efield)"
                    strokeWidth={2.8}
                  />
                ) : (
                  <circle cx={0} cy={0} r={24} fill="none" stroke="var(--c-efield)" strokeWidth={2.5} />
                )}
                <circle cx={0} cy={0} r={3} fill="var(--c-ink)" />
              </svg>

              <div style={{ flex: 1, fontSize: 12, display: 'grid', gap: 4 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                  <span>旋转角 Ω</span>
                  <strong className="num" style={{ color: 'var(--c-efield)' }}>
                    {integral.omegaDeg.toFixed(1)}° ({integral.turns.toFixed(2)} 圈)
                  </strong>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                  <span>灵敏度</span>
                  <strong className="num">{integral.degPerTecu.toFixed(2)} °/TECU</strong>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                  <span>极化失配 PLF</span>
                  <strong className="num" style={{ color: plfInfo.plfDb > 3 ? 'var(--c-warn)' : 'var(--c-ok)' }}>
                    {plfInfo.plfDb >= 50 ? '∞ dB (正交)' : `${plfInfo.plfDb.toFixed(2)} dB`}
                  </strong>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between', color: 'var(--c-ink2)' }}>
                  <span>TEC ±20% 失配摆幅</span>
                  <strong className="num">
                    {swingRange.minDb.toFixed(1)}–{swingRange.maxDb >= 40 ? '∞' : swingRange.maxDb.toFixed(1)} dB
                  </strong>
                </div>
              </div>
            </div>

            {/* Polarization scheme toggles (TX / RX) */}
            <div style={{ display: 'grid', gap: 6, fontSize: 12 }}>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 6 }}>
                <span>发射极化</span>
                <div className="seg">
                  <button type="button" aria-pressed={txPol === 'linear'} onClick={() => setTxPol('linear')}>线极化</button>
                  <button type="button" aria-pressed={txPol === 'rhcp'} onClick={() => setTxPol('rhcp')}>右旋圆</button>
                  <button type="button" aria-pressed={txPol === 'lhcp'} onClick={() => setTxPol('lhcp')}>左旋圆</button>
                </div>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 6 }}>
                <span>接收极化</span>
                <div className="seg">
                  <button type="button" aria-pressed={rxPol === 'linear'} onClick={() => setRxPol('linear')}>线极化</button>
                  <button type="button" aria-pressed={rxPol === 'rhcp'} onClick={() => setRxPol('rhcp')}>右旋圆</button>
                  <button type="button" aria-pressed={rxPol === 'lhcp'} onClick={() => setRxPol('lhcp')}>左旋圆</button>
                </div>
              </div>
              {rxPol === 'linear' && (
                <label className="sl">
                  <span className="lb"><span>接收天线倾角</span><b className="num">{rxAngleDeg}°</b></span>
                  <input type="range" min={0} max={180} step={5} value={rxAngleDeg} onChange={(e) => setRxAngleDeg(parseInt(e.target.value, 10))} />
                </label>
              )}
              <div style={{ fontSize: 11.5, color: 'var(--c-ink3)' }}>
                补救方案对比：线发圆收恒定 <strong className="num">3.01 dB</strong>；同旋向圆发圆收 <strong className="num">0.00 dB</strong>（完全免疫法拉第旋转）。
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
      </MathProse>
  );
});
