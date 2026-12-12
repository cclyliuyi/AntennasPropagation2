import { useEffect, useMemo, useState } from 'react';
import { AlertTriangle, RotateCcw } from 'lucide-react';
import {
  NfAutPreset,
  planNearFieldScan,
  simulatePlanarNfFf,
} from '../../kernel/mimo/index.ts';
import { ReconcileCard } from './ReconcileCard.tsx';
import { MathProse } from '../RichText.tsx';

export interface S6Preset {
  autPreset?: NfAutPreset;
  daLambda?: number;
  probeDistLambda?: number;
  scanLambda?: number;
  spacingLambda?: number;
  edgeWindow?: boolean;
  _nonce?: number;
}

interface S6NearFieldTransformProps {
  preset?: S6Preset | null;
}

export function S6NearFieldTransform({ preset }: S6NearFieldTransformProps) {
  const [autPreset, setAutPreset] = useState<NfAutPreset>('uniform_sq');
  const [daLambda, setDaLambda] = useState(6);
  const [probeDistLambda, setProbeDistLambda] = useState(3);
  const [scanLambda, setScanLambda] = useState(18);
  const [spacingLambda, setSpacingLambda] = useState(0.5);
  const [edgeWindow, setEdgeWindow] = useState(false);

  // Physical G-12 scanner planner state (1.2 m dish @ 12 GHz)
  const [planAngleDeg, setPlanAngleDeg] = useState(45);

  useEffect(() => {
    if (!preset) return;
    if (preset.autPreset) setAutPreset(preset.autPreset);
    if (preset.daLambda !== undefined) setDaLambda(preset.daLambda);
    if (preset.probeDistLambda !== undefined) setProbeDistLambda(preset.probeDistLambda);
    if (preset.scanLambda !== undefined) setScanLambda(preset.scanLambda);
    if (preset.spacingLambda !== undefined) setSpacingLambda(preset.spacingLambda);
    if (preset.edgeWindow !== undefined) setEdgeWindow(preset.edgeWindow);
  }, [preset]);

  const sim = useMemo(
    () =>
      simulatePlanarNfFf({
        autPreset,
        daLambda,
        probeDistLambda,
        scanLambda,
        spacingLambda,
        edgeWindow,
      }),
    [autPreset, daLambda, probeDistLambda, scanLambda, spacingLambda, edgeWindow],
  );

  const g12Plan = useMemo(
    () =>
      planNearFieldScan({
        daM: 1.2,
        freqGhz: 12,
        probeDistM: 0.15,
        targetValidAngleDeg: planAngleDeg,
        spacingLambda: 0.5,
      }),
    [planAngleDeg],
  );

  const nfffMatches = !sim.aliased && sim.validAngleDeg >= 15 && sim.maxDevInValidAngleDb < 1.2;

  return (
    <MathProse>
    <div className="sb wide" id="sb-s6">
      <div className="sb-h">
        <div className="sb-h-l">
          <span className="sb-tag">S6</span>
          <span className="sb-title">平面近场扫描与 2D FFT 近远场变换器（截断有效角 θ_v · 欠采样混叠）</span>
        </div>
        <div className="sb-h-r">
          <button
            type="button"
            className="ibtn sm"
            style={{ borderColor: 'var(--c-warn)', color: spacingLambda > 0.5 ? '#fff' : 'var(--c-warn)', background: spacingLambda > 0.5 ? 'var(--c-warn)' : 'transparent' }}
            onClick={() => setSpacingLambda(1.0)}
          >
            <AlertTriangle size={12} />
            Δ = 1.0λ 触发混叠假瓣
          </button>
          <button
            type="button"
            className="ibtn sm ghost"
            onClick={() => {
              setAutPreset('uniform_sq');
              setDaLambda(6);
              setProbeDistLambda(3);
              setScanLambda(18);
              setSpacingLambda(0.5);
              setEdgeWindow(false);
            }}
          >
            <RotateCcw size={13} />
            重置
          </button>
        </div>
      </div>

      {/* Controls */}
      <div className="sb-ctrl" style={{ display: 'flex', flexWrap: 'wrap', gap: 6, alignItems: 'center' }}>
        <span style={{ fontSize: 12, color: 'var(--c-ink2)' }}>口径分布</span>
        {(
          [
            ['uniform_sq', '均匀方口径'],
            ['cosine_sq', '余弦锥削方口径'],
            ['circ_dish', '圆抛物面口径'],
          ] as const
        ).map(([id, label]) => (
          <button
            key={id}
            type="button"
            className={`ibtn sm${autPreset === id ? ' on' : ''}`}
            onClick={() => setAutPreset(id)}
          >
            {label}
          </button>
        ))}

        <span style={{ fontSize: 12, color: 'var(--c-ink2)', marginLeft: 8 }}>采样步长 Δ</span>
        {[0.25, 0.5, 0.75, 1.0].map((sp) => (
          <button
            key={sp}
            type="button"
            className={`ibtn sm${Math.abs(spacingLambda - sp) < 0.01 ? ' on' : ''}`}
            onClick={() => setSpacingLambda(sp)}
          >
            {sp}λ
          </button>
        ))}

        <button
          type="button"
          className={`ibtn sm${edgeWindow ? ' on' : ''}`}
          style={{ marginLeft: 'auto' }}
          onClick={() => setEdgeWindow((w) => !w)}
        >
          边缘余弦窗：{edgeWindow ? '开' : '关'}
        </button>
      </div>

      <div
        className="sb-ctrl"
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(205px, 1fr))',
          gap: 14,
          borderTop: 'none',
          paddingTop: 0,
        }}
      >
        <label className="ctrl-item">
          <div className="ctrl-top">
            <span>口径尺寸 D_a / λ</span>
            <span className="num">{daLambda}λ</span>
          </div>
          <input type="range" min={4} max={12} step={1} value={daLambda} onChange={(e) => setDaLambda(Number(e.target.value))} />
        </label>

        <label className="ctrl-item">
          <div className="ctrl-top">
            <span>探头扫描面距离 d / λ</span>
            <span className="num">{probeDistLambda}λ</span>
          </div>
          <input type="range" min={2} max={8} step={0.5} value={probeDistLambda} onChange={(e) => setProbeDistLambda(Number(e.target.value))} />
        </label>

        <label className="ctrl-item">
          <div className="ctrl-top">
            <span>扫描面边长 L / λ（有效角 ±{sim.validAngleDeg.toFixed(1)}°）</span>
            <span className="num">{scanLambda}λ</span>
          </div>
          <input type="range" min={8} max={28} step={1} value={scanLambda} onChange={(e) => setScanLambda(Number(e.target.value))} />
        </label>
      </div>

      {/* Main Visualizations */}
      <div className="sb-b">
        {sim.aliased && (
          <div
            style={{
              marginBottom: 12,
              padding: '8px 12px',
              borderRadius: 8,
              border: '1px solid var(--c-warn)',
              background: 'color-mix(in srgb, var(--c-warn) 8%, var(--c-panel))',
              color: 'var(--c-warn)',
              fontSize: 12.5,
              fontWeight: 500,
            }}
          >
            空间欠采样混叠警告：Δ = {spacingLambda}λ &gt; λ/2，平面波谱在可见空间内发生周期折返，远场出现虚假栅瓣！
          </div>
        )}

        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(270px, 1fr))',
            gap: 14,
          }}
        >
          {/* Left: 2D Near-Field Amplitude Heatmap with Scan Truncation Box */}
          <div style={{ background: 'var(--c-bg2)', border: '1px solid var(--c-rule)', borderRadius: 10, padding: 12 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
              <span style={{ fontSize: 12, fontWeight: 600, color: 'var(--c-ink)' }}>
                z = {probeDistLambda}λ 近场幅度平面（蓝框 = L×L 扫描截断）
              </span>
              <span className="num" style={{ fontSize: 11, color: 'var(--c-ink3)' }}>
                {sim.samplePointsPerAxis}×{sim.samplePointsPerAxis} 点
              </span>
            </div>

            <svg viewBox="0 0 224 224" style={{ width: '100%', maxWidth: 235, height: 'auto', display: 'block', margin: '0 auto' }}>
              {/* 32x32 near-field amplitude tiles */}
              {Array.from({ length: sim.nfMapSize * sim.nfMapSize }, (_, idx) => {
                const mx = idx % sim.nfMapSize;
                const my = Math.floor(idx / sim.nfMapSize);
                const amp = sim.nfAmp[idx];
                const cell = 224 / sim.nfMapSize;
                const alpha = Math.pow(amp, 0.7);
                return (
                  <rect
                    key={idx}
                    x={mx * cell}
                    y={my * cell}
                    width={cell + 0.3}
                    height={cell + 0.3}
                    fill="var(--c-beam)"
                    opacity={Math.max(0.03, alpha * 0.92)}
                  />
                );
              })}
              {/* Aperture outline (Da / 32 lambda) */}
              {(() => {
                const apPx = (daLambda / 32) * 224;
                const scPx = Math.min(222, (scanLambda / 32) * 224);
                return (
                  <>
                    <rect
                      x={112 - apPx / 2}
                      y={112 - apPx / 2}
                      width={apPx}
                      height={apPx}
                      fill="none"
                      stroke="var(--c-panel)"
                      strokeWidth="1.4"
                      strokeDasharray="3 2"
                    />
                    <rect
                      x={112 - scPx / 2}
                      y={112 - scPx / 2}
                      width={scPx}
                      height={scPx}
                      fill="none"
                      stroke="var(--c-geom)"
                      strokeWidth="2"
                    />
                  </>
                );
              })()}
            </svg>

            {/* G-12 Physical Planner Bar */}
            <div
              style={{
                marginTop: 10,
                padding: '8px 10px',
                borderRadius: 8,
                background: 'var(--c-panel)',
                border: '1px solid var(--c-rule)',
                fontSize: 11.5,
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 4 }}>
                <span style={{ fontWeight: 600, color: 'var(--c-ink)' }}>工程扫码盘点（1.2 m 碟 @ 12 GHz, d=0.15 m）</span>
                <div style={{ display: 'flex', gap: 4 }}>
                  {[30, 45, 60].map((a) => (
                    <button
                      key={a}
                      type="button"
                      className={`ibtn sm${planAngleDeg === a ? ' on' : ''}`}
                      style={{ height: 22, padding: '0 6px', fontSize: 11 }}
                      onClick={() => setPlanAngleDeg(a)}
                    >
                      ±{a}°
                    </button>
                  ))}
                </div>
              </div>
              <div className="num" style={{ color: 'var(--c-ink2)' }}>
                需扫描框 L = <strong>{g12Plan.scanSizeM.toFixed(3)} m</strong> · Δ = {g12Plan.spacingMm.toFixed(2)} mm · 点数{' '}
                <strong>
                  {g12Plan.pointsPerAxis}×{g12Plan.pointsPerAxis} = {g12Plan.totalPoints.toLocaleString()}
                </strong>
              </div>
            </div>
          </div>

          {/* Right: 2D FFT Transformed vs Direct Far-Field Cut */}
          <div style={{ background: 'var(--c-bg2)', border: '1px solid var(--c-rule)', borderRadius: 10, padding: 12, display: 'flex', flexDirection: 'column', justifyContent: 'space-between' }}>
            <div>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
                <span style={{ fontSize: 12.5, fontWeight: 600, color: 'var(--c-ink)' }}>
                  2D FFT 变换远场（实线）vs 口径直接远场（虚线）
                </span>
                <span className="num" style={{ fontSize: 11, color: 'var(--c-geom)' }}>
                  有效角 ±{sim.validAngleDeg.toFixed(1)}°
                </span>
              </div>

              <svg viewBox="0 0 380 215" style={{ width: '100%', height: 'auto', display: 'block' }}>
                {(() => {
                  const xOf = (deg: number) => 38 + ((deg + 80) / 160) * 328;
                  const yOf = (db: number) => 16 + ((-Math.max(-55, Math.min(2, db))) / 57) * 174;
                  const dirPath = sim.anglesDeg
                    .map((d, i) => `${i === 0 ? 'M' : 'L'}${xOf(d).toFixed(1)},${yOf(sim.directFarFieldDb[i]).toFixed(1)}`)
                    .join(' ');
                  const trPath = sim.anglesDeg
                    .map((d, i) => `${i === 0 ? 'M' : 'L'}${xOf(d).toFixed(1)},${yOf(sim.transformedFarFieldDb[i]).toFixed(1)}`)
                    .join(' ');
                  const vClamped = Math.min(80, sim.validAngleDeg);
                  return (
                    <>
                      {/* Shaded gray unreliable zones outside +-validAngle (A6) */}
                      <rect
                        x={xOf(-80)}
                        y="16"
                        width={Math.max(0, xOf(-vClamped) - xOf(-80))}
                        height="174"
                        fill="var(--c-ink3)"
                        opacity="0.11"
                      />
                      <rect
                        x={xOf(vClamped)}
                        y="16"
                        width={Math.max(0, xOf(80) - xOf(vClamped))}
                        height="174"
                        fill="var(--c-ink3)"
                        opacity="0.11"
                      />

                      {[0, -10, -20, -30, -40, -50].map((db) => (
                        <g key={db}>
                          <line x1="38" y1={yOf(db)} x2="366" y2={yOf(db)} stroke="var(--c-rule)" strokeWidth="0.8" />
                          <text x="33" y={yOf(db) + 3} textAnchor="end" fontSize="9" fill="var(--c-ink3)" fontFamily="var(--font-mono)">
                            {db}
                          </text>
                        </g>
                      ))}
                      {[-80, -60, -40, -20, 0, 20, 40, 60, 80].map((deg) => (
                        <text key={deg} x={xOf(deg)} y="206" textAnchor="middle" fontSize="9" fill="var(--c-ink3)" fontFamily="var(--font-mono)">
                          {deg}°
                        </text>
                      ))}

                      {/* Valid angle vertical lines */}
                      <line x1={xOf(-vClamped)} y1="16" x2={xOf(-vClamped)} y2="190" stroke="var(--c-geom)" strokeWidth="1.2" strokeDasharray="3 2" />
                      <line x1={xOf(vClamped)} y1="16" x2={xOf(vClamped)} y2="190" stroke="var(--c-geom)" strokeWidth="1.2" strokeDasharray="3 2" />
                      <text x={xOf(vClamped) + 4} y="30" fontSize="8.5" fill="var(--c-ink3)" fontFamily="var(--font-sans)">
                        A6 截断外不可信
                      </text>

                      <path d={dirPath} fill="none" stroke="var(--c-ink3)" strokeWidth="1.4" strokeDasharray="4 3" />
                      <path
                        d={trPath}
                        fill="none"
                        stroke={sim.aliased ? 'var(--c-warn)' : 'var(--c-beam)'}
                        strokeWidth="2.1"
                      />
                    </>
                  );
                })()}
              </svg>
            </div>

            <ReconcileCard
              title="近远场变换核验（2D FFT 平面波谱 vs 口径直接远场）"
              leftLabel="近场 2D FFT 变换远场"
              leftValue={`±${sim.validAngleDeg.toFixed(1)}° 内`}
              leftSub={`步长 ${spacingLambda}λ · ${sim.samplePointsPerAxis}² 采样`}
              rightLabel="直接远场基准最大偏差"
              rightValue={`${sim.maxDevInValidAngleDb.toFixed(2)} dB`}
              rightSub="统计范围：−30 dB 以上主副瓣"
              matches={nfffMatches}
              deltaText={nfffMatches ? '有效角内吻合' : sim.aliased ? '欠采样混叠失真' : '扫描框截断误差大'}
              mismatchTitle="为什么变换远场与真实远场对不上？"
              mismatchReason={
                sim.aliased
                  ? `采样步长 Δ = ${spacingLambda}λ 超过了奈奎斯特上限 λ/2，高频平面波谱混叠进主波束与副瓣区域，导致方向图严重畸变。`
                  : `扫描面边长 L = ${scanLambda}λ 相对口径 D_a = ${daLambda}λ 过窄，边缘场强尚未衰减完毕即被硬截断，产生额外旁瓣误差。尝试拉大 L 或开启边缘余弦窗。`
              }
              matchNote="满足 Δ ≤ λ/2 且扫描框留出足够裕量时，仅需在 3λ 近处扫描即可用 2D FFT 精确重构远场方向图。"
            />
          </div>
        </div>
      </div>
    </div>
      </MathProse>
  );
}
