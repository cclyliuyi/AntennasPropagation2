import { useEffect, useMemo, useState } from 'react';
import {
  computeFullPatternMetrics,
  cosqExponentFromHpbw,
  krausDirectivity,
  taiPereiraDirectivity,
  type PatternPresetId,
  type PatternSpec,
} from '../../kernel/metrics/index.ts';
import { KernelPeek } from '../KernelPeek.tsx';
import { MathProse } from '../RichText.tsx';

interface S2SolidAngleIntegratorProps {
  externalPreset?: Record<string, unknown> | null;
}

export function S2SolidAngleIntegrator({ externalPreset }: S2SolidAngleIntegratorProps) {
  const [patternId, setPatternId] = useState<PatternPresetId>('cosq');
  const [hpbwDeg, setHpbwDeg] = useState(45);
  const [showPatch, setShowPatch] = useState(true);
  const [showQuadNodes, setShowQuadNodes] = useState(false);

  useEffect(() => {
    if (!externalPreset) return;
    if (typeof externalPreset.patternId === 'string') {
      setPatternId(externalPreset.patternId as PatternPresetId);
    }
    if (typeof externalPreset.hpbwDeg === 'number') {
      setHpbwDeg(externalPreset.hpbwDeg);
    }
  }, [externalPreset]);

  const q = useMemo(() => cosqExponentFromHpbw(hpbwDeg), [hpbwDeg]);
  const spec: PatternSpec = useMemo(
    () =>
      patternId === 'cosq'
        ? { id: 'cosq', q, placement: 'aperture' }
        : patternId === 'uniformCircular'
          ? { id: 'uniformCircular', diamLambda: 10, placement: 'aperture' }
          : { id: patternId, placement: 'wire' },
    [patternId, q],
  );

  const metrics = useMemo(() => computeFullPatternMetrics(spec), [spec]);
  const dir = metrics.directivity;

  // Kraus & Tai-Pereira estimates from E/H HPBWs (for wire donuts, H-plane is 360°)
  const th1 = metrics.eCut.omni ? 360 : metrics.eCut.hpbwDeg ?? 90;
  const th2 = metrics.hCut.omni ? 360 : metrics.hCut.hpbwDeg ?? th1;
  const kraus = krausDirectivity(th1, th2);
  const taiP = taiPereiraDirectivity(th1, th2);
  const krausErrDb = kraus.dbi - dir.directivityDbi;

  // For energy conservation bar: total Prad = 1 W => U_iso = 1/(4*pi) = 0.0796 W/sr, U_max = D / (4*pi)
  const uMax = dir.directivity / (4 * Math.PI);
  const capRad = (dir.capHalfAngleDeg * Math.PI) / 180;
  const R = 96;

  // Generate spherical cap polygon on orthographic front-top projection (pointing up along +z)
  const capTopY = -R * Math.cos(capRad);
  const capRx = R * Math.sin(capRad);
  const capRy = capRx * 0.28;

  return (
    <MathProse>
    <div className="sbx" id="sbx-S2" data-testid="s2-solid-angle">
      <div className="sbx-h">
        <span className="sb-id">S2</span>
        <span className="sbx-t">立体角与方向性积分器 · 观察球等效补丁 × 能量守恒条</span>
        <span style={{ flex: 1 }} />
        <button
          type="button"
          className="ibtn sm"
          onClick={() => {
            setPatternId('halfwave');
          }}
        >
          半波振子 (7.66 sr)
        </button>
        <button
          type="button"
          className="ibtn sm pri"
          onClick={() => {
            setPatternId('cosq');
            setHpbwDeg(10);
          }}
        >
          10° 铅笔波束 (0.034 sr)
        </button>
      </div>

      <div className="sbx-c" style={{ display: 'flex', flexWrap: 'wrap', gap: 14, alignItems: 'center' }}>
        <div className="seg" role="group" aria-label="方向图模型">
          {[
            ['isotropic', '各向同性'],
            ['hertz', '基本振子'],
            ['halfwave', '半波振子'],
            ['cosq', 'cos^q 铅笔波束'],
            ['uniformCircular', '10λ 圆口径'],
          ].map(([id, label]) => (
            <button
              key={id}
              type="button"
              aria-pressed={patternId === id}
              onClick={() => setPatternId(id as PatternPresetId)}
            >
              {label}
            </button>
          ))}
        </div>

        {patternId === 'cosq' && (
          <label className="sl" data-tok="beam" style={{ minWidth: 220, flex: 1 }}>
            <span className="lb">
              <span>半功率波束宽度 HPBW</span>
              <b className="num">{hpbwDeg.toFixed(0)}° (q = {q.toFixed(1)})</b>
            </span>
            <input
              type="range"
              min={5}
              max={150}
              step={1}
              value={hpbwDeg}
              onChange={(e) => setHpbwDeg(Number(e.target.value))}
            />
          </label>
        )}

        <label className="chk" style={{ fontSize: 12 }}>
          <input type="checkbox" checked={showPatch} onChange={(e) => setShowPatch(e.target.checked)} />
          显示等效球冠补丁 Ω_A
        </label>
        <label className="chk" style={{ fontSize: 12 }}>
          <input type="checkbox" checked={showQuadNodes} onChange={(e) => setShowQuadNodes(e.target.checked)} />
          显示求积节点
        </label>
      </div>

      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(310px, 1fr))',
          gap: 16,
          padding: 16,
          background: 'var(--c-panel)',
        }}
      >
        {/* Left: Observation sphere with solid-angle cap */}
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center' }}>
          <svg viewBox="-135 -125 270 255" width="100%" style={{ maxWidth: 300 }}>
            {/* Sphere outline & latitude/longitude lines */}
            <circle cx={0} cy={0} r={R} fill="var(--c-sunk)" stroke="var(--c-rule2)" strokeWidth={1.3} />
            {[-60, -30, 0, 30, 60].map((lat) => {
              const rad = (lat * Math.PI) / 180;
              const y = -R * Math.sin(rad);
              const rx = R * Math.cos(rad);
              return (
                <ellipse
                  key={lat}
                  cx={0}
                  cy={y}
                  rx={rx}
                  ry={rx * 0.25}
                  fill="none"
                  stroke="var(--c-rule)"
                  strokeWidth={0.8}
                  strokeDasharray={lat === 0 ? undefined : '2 2'}
                />
              );
            })}
            <ellipse cx={0} cy={0} rx={R * 0.45} ry={R} fill="none" stroke="var(--c-rule)" strokeWidth={0.8} />
            <line x1={0} y1={-R - 14} x2={0} y2={R + 10} stroke="var(--c-ink3)" strokeWidth={0.9} strokeDasharray="3 3" />

            {/* Equivalent Solid Angle Spherical Cap Patch (strictly 2*pi*(1 - cos alpha) = Omega_A) */}
            {showPatch && (
              <g>
                {dir.capHalfAngleDeg >= 179.5 ? (
                  <circle cx={0} cy={0} r={R} fill="color-mix(in srgb, var(--c-beam) 26%, transparent)" stroke="var(--c-beam)" strokeWidth={1.6} />
                ) : (
                  <>
                    <path
                      d={`M ${-capRx} ${capTopY} A ${R} ${R} 0 ${dir.capHalfAngleDeg > 90 ? 1 : 0} 1 ${capRx} ${capTopY} A ${capRx} ${capRy} 0 0 1 ${-capRx} ${capTopY} Z`}
                      fill="color-mix(in srgb, var(--c-beam) 32%, transparent)"
                      stroke="var(--c-beam)"
                      strokeWidth={1.8}
                    />
                    <ellipse
                      cx={0}
                      cy={capTopY}
                      rx={capRx}
                      ry={capRy}
                      fill="color-mix(in srgb, var(--c-beam) 18%, transparent)"
                      stroke="var(--c-beam)"
                      strokeWidth={1.3}
                    />
                  </>
                )}
              </g>
            )}

            {/* Quadrature nodes along meridian */}
            {showQuadNodes &&
              Array.from({ length: 16 }, (_, i) => {
                const th = ((i + 0.5) / 16) * Math.PI;
                return (
                  <circle
                    key={i}
                    cx={R * Math.sin(th) * 0.45}
                    cy={-R * Math.cos(th)}
                    r={2.5}
                    fill="var(--c-geom)"
                  />
                );
              })}

            <text x={0} y={R + 22} textAnchor="middle" fontSize={11} fill="var(--c-ink2)" fontFamily="var(--f-mono)">
              等效球冠半角 α = {dir.capHalfAngleDeg.toFixed(1)}° · 占全球面 {(dir.sphereFraction * 100).toFixed(2)}%
            </text>
          </svg>
        </div>

        {/* Right: Energy Conservation Bar + Exact vs Kraus vs Tai-Pereira */}
        <div style={{ display: 'grid', gap: 12, alignContent: 'center' }}>
          {/* Conservation meter */}
          <div style={{ padding: 12, background: 'var(--c-sunk)', borderRadius: 8, border: '1px solid var(--c-rule)' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12, marginBottom: 6 }}>
              <strong style={{ color: 'var(--c-ink)' }}>能量守恒条（固定总辐射功率 P_rad = 1.00 W）</strong>
              <span className="num" style={{ color: 'var(--c-beam)' }}>U_max = {uMax.toFixed(3)} W/sr</span>
            </div>
            <div style={{ display: 'grid', gap: 6 }}>
              <div>
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 11, color: 'var(--c-ink3)' }}>
                  <span>各向同性平均 U_iso = 1/(4π)</span>
                  <span className="num">0.0796 W/sr（基准 0 dBi）</span>
                </div>
                <div style={{ height: 8, background: 'var(--c-rule)', borderRadius: 4, overflow: 'hidden' }}>
                  <div style={{ width: '8%', height: '100%', background: 'var(--c-approx)' }} />
                </div>
              </div>
              <div>
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 11, color: 'var(--c-ink2)' }}>
                  <span>当前峰值强度 U_max（dB 标尺，0 → 35 dBi）</span>
                  <span className="num" style={{ color: 'var(--c-beam)', fontWeight: 600 }}>
                    {dir.directivityDbi.toFixed(2)} dBi ({dir.directivity.toFixed(2)}×)
                  </span>
                </div>
                <div style={{ height: 10, background: 'var(--c-rule)', borderRadius: 4, overflow: 'hidden' }}>
                  <div
                    style={{
                      width: `${Math.min(100, Math.max(4, (dir.directivityDbi / 35) * 100))}%`,
                      height: '100%',
                      background: 'var(--c-beam)',
                      transition: 'width 0.18s',
                    }}
                  />
                </div>
              </div>
            </div>
          </div>

          {/* Readouts grid */}
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
            <div style={{ padding: 10, border: '1px solid var(--c-rule)', borderRadius: 6 }}>
              <div style={{ fontSize: 11, color: 'var(--c-ink3)' }}>波束立体角 Ω_A</div>
              <div className="num" style={{ fontSize: 16, fontWeight: 600, color: 'var(--c-geom)' }}>
                {dir.omegaASr.toFixed(4)} sr
              </div>
              <div className="num" style={{ fontSize: 11.5, color: 'var(--c-ink2)' }}>
                {dir.omegaASqDeg.toFixed(1)} 平方度（全球面 41 253）
              </div>
            </div>
            <div style={{ padding: 10, border: '1px solid var(--c-rule)', borderRadius: 6 }}>
              <div style={{ fontSize: 11, color: 'var(--c-ink3)' }}>精确数值积分方向性 D</div>
              <div className="num" style={{ fontSize: 16, fontWeight: 600, color: 'var(--c-beam)' }}>
                {dir.directivityDbi.toFixed(2)} dBi
              </div>
              <div className="num" style={{ fontSize: 11.5, color: 'var(--c-ink2)' }}>
                线性 {dir.directivity.toFixed(2)} · {dir.directivityDbd.toFixed(2)} dBd
              </div>
            </div>
          </div>

          {/* A1 Approximation Meter: Kraus vs Tai-Pereira */}
          <div
            style={{
              padding: '10px 12px',
              borderRadius: 6,
              border: `1px solid ${Math.abs(krausErrDb) > 0.6 ? 'var(--c-warn)' : 'var(--c-rule)'}`,
              background: 'var(--c-sunk)',
              fontSize: 12,
              display: 'grid',
              gap: 4,
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 6 }}>
              <strong style={{ color: 'var(--c-ink)' }}>A1 误差计 · Kraus 近似 vs 精确积分</strong>
              <span
                className="num"
                style={{
                  color: Math.abs(krausErrDb) > 0.6 ? 'var(--c-warn)' : 'var(--c-ok)',
                  fontWeight: 600,
                }}
              >
                偏差 {krausErrDb >= 0 ? '+' : ''}
                {krausErrDb.toFixed(2)} dB
              </span>
            </div>
            <div className="num" style={{ color: 'var(--c-ink2)' }}>
              Kraus (41253 / {th1.toFixed(1)}°×{th2.toFixed(1)}°) = <strong>{kraus.linear.toFixed(2)}</strong> ({kraus.dbi.toFixed(2)} dBi)
            </div>
            <div className="num" style={{ color: 'var(--c-ink3)', fontSize: 11.5 }}>
              Tai–Pereira (72815 / (θ₁²+θ₂²)) = {taiP.linear.toFixed(2)} ({taiP.dbi.toFixed(2)} dBi)
            </div>
          </div>
        </div>
      </div>

      <KernelPeek
        modelName="metrics/directivity.ts"
        validity="球面高斯-勒让德精确求积（P1 归一误差 < 10⁻⁵）；Kraus 近似仅适用于单一窄主瓣低副瓣天线。"
        formulas={[
          'Ω_A = ∮|F(θ,φ)|² sinθ dθ dφ',
          'D = 4π / Ω_A,  2π(1 − cos α) = Ω_A',
          'D_Kraus = 41253 / (θ₁° θ₂°)',
        ]}
        metrics={[
          { label: 'Ω_A', value: `${dir.omegaASr.toFixed(5)} sr` },
          { label: 'D_exact', value: `${dir.directivity.toFixed(3)}` },
          { label: 'D_Kraus', value: `${kraus.linear.toFixed(3)}` },
        ]}
      />
    </div>
      </MathProse>
  );
}
