import { useEffect, useMemo, useState } from 'react';
import {
  computeFullPatternMetrics,
  cosqExponentFromHpbw,
  directivityFromU,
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

// Axisymmetric, normalized power. Keeping the entire main lobe identical
// isolates the extra solid angle due solely to the ring of sidelobe power.
export function comparisonPattern(theta: number, sidePeak: number) {
  const a = Math.abs(theta);
  if (a <= Math.PI / 3) return Math.cos(1.5 * a) ** 2;
  if (a < 2 * Math.PI / 3) return sidePeak * Math.sin(3 * a) ** 2;
  return 0;
}

export function integrateComparison(sidePeak: number) {
  // 12 panels place the piecewise boundaries on quadrature panel edges.
  return directivityFromU(theta => comparisonPattern(theta, sidePeak), 1, 1, 12);
}

const mainOnly = integrateComparison(0);

function EqualWidthComparison() {
  const [percent, setPercent] = useState(0);
  const sidePeak = percent / 100;
  const current = useMemo(() => integrateComparison(sidePeak), [sidePeak]);
  const extra = current.omegaA - mainOnly.omegaA;
  const next = useMemo(() => integrateComparison((percent + 1) / 100), [percent]);
  const clears = current.directivityDbi >= 9;
  const curve = (low: number, high: number) => Array.from({ length: high - low + 1 }, (_, index) => {
    const angle = low + index;
    const power = comparisonPattern(angle * Math.PI / 180, sidePeak);
    return `${232 + angle * 1.6},${(176 - 146 * power).toFixed(2)}`;
  }).join(' ');

  return (
    <div style={{ display: 'grid', gap: 10, borderTop: '1px solid var(--c-rule)', padding: 16, background: 'var(--c-paper)' }}>
      <strong>主瓣一样宽，方向性就一样吗？</strong>
      <p style={{ margin: 0, fontSize: 14, lineHeight: 1.7 }}>
        换成一副绕主轴对称的示例天线。主瓣两侧的半功率点始终在 ±30°。只调副瓣，观察整球积分怎样变化。
      </p>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 270px), 1fr))', gap: 18, alignItems: 'center' }}>
        <svg viewBox="0 0 464 219" role="img" width="100%"
          aria-label={`归一化功率切面。半功率波束宽度 60°，副瓣峰值为主瓣的 ${percent}%`}>
          <g fontSize="14" fill="var(--c-ink2)">
            <text x="18" y="22">归一化功率</text>
            <text x="446" y="22" textAnchor="end">主瓣宽 60°</text>
            <path d="M26 176H438M232 30V176" stroke="var(--c-rule2)" />
            <path d="M26 103H438" stroke="var(--c-ink3)" strokeDasharray="4 5" />
            <text x="27" y="95">50%</text>
            <polygon points={curve(-60, 60)} stroke="var(--c-pine)" strokeWidth="2.5" fill="var(--c-pine)" fillOpacity=".12" />
            {[-120, 60].map(start => (
              <polygon key={start} points={curve(start, start + 60)} stroke="var(--c-copper)" strokeWidth="2.5"
                fill="var(--c-copper)" fillOpacity=".22" />
            ))}
            {[-30, 30].map(angle => (
              <g key={angle} transform={`translate(${232 + angle * 1.6},103)`}>
                <path d="M0 0V73" stroke="var(--c-pine)" strokeDasharray="3 3" />
                <circle r="4" fill="var(--c-pine)" />
              </g>
            ))}
            {[-120, -90, -30, 0, 30, 90, 120].map(angle => (
              <text key={angle} x={232 + angle * 1.6} y="200" textAnchor="middle">{angle}°</text>
            ))}
            <text x="376" y={165 - 146 * sidePeak} textAnchor="middle" fill="var(--c-copper)">副瓣 {percent}%</text>
          </g>
        </svg>
        <div style={{ display: 'grid', gap: 10, fontSize: 13 }}>
          <label className="sl" data-tok="beam">
            <span className="lb"><span>副瓣峰值与主瓣峰值的功率比</span><b>{percent}%</b></span>
            <input type="range" min={0} max={40} step={1} value={percent}
              aria-label="副瓣相对峰值功率" aria-valuetext={percent + '%'}
              onChange={event => setPercent(Number(event.target.value))} />
          </label>
          <div role="group" aria-label="副瓣功率预设" style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
            {[0, 10, 15, 25, 40].map(value => (
              <button key={value} type="button" className="ibtn sm" aria-pressed={percent === value}
                onClick={() => setPercent(value)}>{value ? value + '%' : '无副瓣'}</button>
            ))}
          </div>
          <table style={{ textAlign: 'right', width: '100%', lineHeight: 1.9 }}>
            <thead><tr><th scope="col" style={{ textAlign: 'left' }}>功率图</th><th scope="col">Ω_A / sr</th><th scope="col">D</th><th scope="col">D / dBi</th></tr></thead>
            <tbody>
              {[mainOnly, current].map((result, i) => (
                <tr key={i} className="num" style={{ color: i ? 'var(--c-copper)' : 'var(--c-pine)' }}>
                  <th scope="row" style={{ textAlign: 'left' }}>{i ? '当前' : '只含主瓣'}</th>
                  <td>{result.omegaA.toFixed(3)}</td>
                  <td>{result.directivity.toFixed(2)}</td>
                  <td>{result.directivityDbi.toFixed(2)}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <div role="status" style={{ lineHeight: 1.65 }}>
            {percent === 0 ? '现在两幅图完全相同。试着加一点副瓣功率。' :
              `副瓣增加了 ${extra.toFixed(3)} sr，占总辐射功率的 ${(100 * extra / current.omegaA).toFixed(1)}%。总功率相同时，主瓣峰值降低 ${(mainOnly.directivityDbi - current.directivityDbi).toFixed(2)} dB。`}
              <div>总辐射功率 1 W，主轴辐射强度 {(1000/current.omegaA).toFixed(2)} mW/sr。</div>
              <strong>{clears
                ? next.directivityDbi < 9
                  ? '这一档达到 9 dBi。再升一个百分点，方向性只剩 ' + next.directivityDbi.toFixed(2) + ' dBi。'
                  : '达到 9 dBi。还能容许更强的副瓣吗？'
                : '未达到 9 dBi。向左调，每次减一个百分点。'}</strong>
          </div>
        </div>
      </div>
      <details style={{ fontSize: 13, color: 'var(--c-ink2)', lineHeight: 1.75 }}>
        <summary>这两幅方向图怎样积分？</summary>
        从主轴量起，0° 到 60° 的归一化功率为 cos²(1.5θ)，60° 到 120° 为所选功率比乘 sin²(3θ)，其余方向取零。
        切面图左、右的副瓣属于同一个环。每个极角处的功率乘 2π sinθ dθ 再求和，得到波束立体角。
      </details>
    </div>
  );
}

export function S2SolidAngleIntegrator({ externalPreset }: S2SolidAngleIntegratorProps) {
  const [patternId, setPatternId] = useState<PatternPresetId>('hertz');
  const [hpbwDeg, setHpbwDeg] = useState(45);
  const [showPatch, setShowPatch] = useState(true);
  const [showQuadNodes, setShowQuadNodes] = useState(false);
  const [comparisonKey, resetComparison] = useState(0);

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
        <span className="sbx-t">用整球积分比较方向性</span>
        <span style={{ flex: 1 }} />
        <button type="button" className="ibtn sm" onClick={() => {
          resetComparison(k => k + 1); setPatternId('hertz'); setHpbwDeg(45); setShowPatch(true); setShowQuadNodes(false);
        }}>恢复两组实验</button>
      </div>
      <EqualWidthComparison key={comparisonKey}/>
      <div className="sbx-h">
        <span className="sbx-t">换一个模型，查看球面上每一块的贡献</span>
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
        <div className="seg" role="group" aria-label="方向图模型" style={{ flexWrap: 'wrap' }}>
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
          显示等效球冠
        </label>
        <label className="chk" style={{ fontSize: 12 }}>
          <input type="checkbox" checked={showQuadNodes} onChange={(e) => setShowQuadNodes(e.target.checked)} />
          示意积分采样点
        </label>
      </div>

      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 310px), 1fr))',
          gap: 16,
          padding: 16,
          background: 'var(--c-panel)',
        }}
      >
        {/* Left: Observation sphere with solid-angle cap */}
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center' }}>
          <svg viewBox="-144 -125 288 255" width="100%" style={{ maxWidth: 300 }}>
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
          <p style={{ fontSize: 13, lineHeight: 1.7, margin: 0, color: 'var(--c-ink2)' }}>
            {patternId === 'hertz' && '基本振子的实际辐射沿腰部最强，轴向为零。'}
            球冠表示假想的等效面积。让这一区域处处达到峰值、其他方向取零，积分后的总功率保持不变。
          </p>
        </div>

        {/* Right: Energy Conservation Bar + Exact vs Kraus vs Tai-Pereira */}
        <div style={{ display: 'grid', gap: 12, alignContent: 'center' }}>
          {/* Conservation meter */}
          <div style={{ padding: 12, background: 'var(--c-sunk)', borderRadius: 8, border: '1px solid var(--c-rule)' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', fontSize: 12, marginBottom: 6 }}>
              <strong style={{ color: 'var(--c-ink)' }}>总辐射功率固定为 1 W</strong>
              <span className="num" style={{ color: 'var(--c-beam)' }}>U_max = {uMax.toFixed(3)} W/sr</span>
            </div>
            <div style={{ display: 'grid', gap: 6 }}>
              <div>
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 11, color: 'var(--c-ink3)' }}>
                  <span>各向同性平均 U_iso = 1/(4π)</span>
                  <span className="num">0.0796 W/sr（基准 0 dBi）</span>
                </div>
                <div style={{ height: 8, background: 'var(--c-rule)', borderRadius: 4, overflow: 'hidden' }}>
                  <div style={{ width: `${100 / dir.directivity}%`, height: '100%', background: 'var(--c-approx)' }} />
                </div>
              </div>
              <div>
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 11, color: 'var(--c-ink2)' }}>
                  <span>峰值与平均值之比</span>
                  <span className="num" style={{ color: 'var(--c-beam)', fontWeight: 600 }}>
                    {dir.directivityDbi.toFixed(2)} dBi ({dir.directivity.toFixed(2)}×)
                  </span>
                </div>
                <div style={{ height: 10, background: 'var(--c-rule)', borderRadius: 4, overflow: 'hidden' }}>
                  <div
                    style={{
                      width: '100%',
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
              <strong style={{ color: 'var(--c-ink)' }}>Kraus 近似与整球积分</strong>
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
              Kraus 41253 / ({th1.toFixed(1)} × {th2.toFixed(1)}) = <strong>{kraus.linear.toFixed(2)}</strong> ({kraus.dbi.toFixed(2)} dBi)
            </div>
            <div className="num" style={{ color: 'var(--c-ink3)', fontSize: 11.5 }}>
              Tai–Pereira (72815 / (θ₁²+θ₂²)) = {taiP.linear.toFixed(2)} ({taiP.dbi.toFixed(2)} dBi)
            </div>
            {(metrics.hCut.omni || metrics.eCut.omni) && (
              <div style={{ color: 'var(--c-warn)', lineHeight: 1.6 }}>
                全向切面没有半功率点。上面用 360° 试代只是为了检验近似的局限，请采用整球积分值。
              </div>
            )}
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
