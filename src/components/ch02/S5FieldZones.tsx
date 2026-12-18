import { useEffect, useState } from 'react';
import {
  C0,
  fieldZoneBoundaries,
  ZONE_PRESETS,
  formatDistanceM,
} from '../../kernel/radiation/index.ts';
import { MathProse } from '../RichText.tsx';

interface S5FieldZonesProps {
  externalPreset?: Record<string, unknown> | null;
}

export function apertureReading(daM: number, lambdaM: number, rangeM: number) {
  const radiusSq = (daM / 2) ** 2;
  const extraM = radiusSq / (Math.hypot(rangeM, daM / 2) + rangeM);
  return { extraM, degrees: 360 * extraM / lambdaM };
}

export function S5FieldZones({ externalPreset }: S5FieldZonesProps) {
  const [rangeM, setRangeM] = useState(6);
  const [daM, setDaM] = useState(.3);
  const [freqHz, setFreqHz] = useState(C0/.03);

  useEffect(() => {
    if (!externalPreset) return;
    if (typeof externalPreset.daM === 'number') setDaM(externalPreset.daM);
    if (typeof externalPreset.freqHz === 'number') setFreqHz(externalPreset.freqHz);
  }, [externalPreset]);

  const z = fieldZoneBoundaries(daM, freqHz);
  const { extraM, degrees } = apertureReading(daM, z.lambdaM, rangeM);
  const ok = rangeM >= z.farStartM - 1e-10;

  // Log distance axis: 1 mm (1e-3 m) to 1000 km (1e6 m) -> 9 decades
  const W = 740;
  const H = 140;
  const padL = 24;
  const padR = 24;
  const axisY = 76;
  const plotW = W - padL - padR;

  const dToX = (m: number) => {
    const lv = Math.max(-3, Math.min(6, Math.log10(Math.max(1e-3, m))));
    return padL + ((lv - -3) / 9) * plotW;
  };

  const reactiveEndX = dToX(z.reactiveEndM);
  const farStartX = dToX(z.farStartM);

  // Sliders (logarithmic)
  const daSlider = (Math.log10(daM) - -3) / (Math.log10(500) - -3); // 1 mm..500 m
  const fSlider = (Math.log10(freqHz) - 4) / (Math.log10(300e9) - 4); // 10 kHz..300 GHz

  const fmtFreq = (hz: number) => {
    if (hz >= 1e9) return `${(hz / 1e9).toFixed(2)} GHz`;
    if (hz >= 1e6) return `${(hz / 1e6).toFixed(2)} MHz`;
    return `${(hz / 1e3).toFixed(1)} kHz`;
  };

  return (
    <MathProse>
    <div className="sbx" id="sbx-S5">
      <div className="sbx-h">
        <span className="sb-id">S5</span>
        <span className="sb-t">有限尺寸天线场区边界计算器（1 mm – 1000 km 对数尺）</span>
        <span style={{ flex: 1 }} />
        <span className={`tag-badge num${z.isElectricallySmall ? ' warn' : ' ok'}`}>
          D_a / λ = {z.daOverLambda < 0.01 ? z.daOverLambda.toExponential(2) : z.daOverLambda.toFixed(2)}
          {z.isElectricallySmall ? ' · 电小天线 (触发三判据)' : ' · 电大/常规天线'}
        </span>
      </div>

      <div className="r2-presets" data-no-math="true">
        {[.3, .6].map(d => <button key={d} type="button" className="ibtn sm"
          aria-pressed={daM === d && freqHz === C0/.03}
          onClick={() => { setDaM(d); if (d === .3) setRangeM(6); setFreqHz(C0/.03); }}>
          {d === .3 ? '复位到 30 cm' : '加宽到 60 cm'}
        </button>)}
        <span>λ = {formatDistanceM(z.lambdaM)}　·　按三项判据取 {formatDistanceM(z.farStartM)}</span>
      </div>
        <div className="r2-presets" data-no-math="true" role="group" aria-label="固定测轨长度，比较边缘相位差">
          <span>测距</span>
          {[6, 12, 24].map(m => <button key={m} type="button" className="ibtn sm" aria-pressed={m === rangeM} onClick={() => setRangeM(m)}>{m} m</button>)}
          <span>边缘多走 {(extraM * 1000).toPrecision(4)} mm　相位落后 {degrees.toPrecision(4)}°</span>
          <span>{ok ? '测距满足三项判据' : degrees > 22.5 ? '相位差超过 22.5°' : '几何相位差合格，测距仍未满足三项判据'}</span>
        </div>
      {/* Presets bar */}
      <div style={{ padding: '10px 14px', borderBottom: '1px solid var(--c-rule)', background: 'var(--c-sunk)', display: 'flex', flexWrap: 'wrap', gap: 6, alignItems: 'center' }}>
        <span style={{ fontSize: 12, color: 'var(--c-ink3)', marginRight: 4 }}>换一副天线</span>
        {ZONE_PRESETS.map((p) => {
          const active = Math.abs(daM - p.daM) / p.daM < 0.02 && Math.abs(freqHz - p.freqHz) / p.freqHz < 0.02;
          return (
            <button
              key={p.id}
              type="button"
              className={`ibtn sm${active ? ' pri' : ''}`}
              onClick={() => {
                setDaM(p.daM);
                setFreqHz(p.freqHz);
              }}
            >
              {p.label}
            </button>
          );
        })}
      </div>

      {/* Main logarithmic distance ruler SVG */}
      <div style={{ padding: '12px 14px', background: 'var(--c-paper)' }}>
        <svg viewBox={`0 0 ${W} ${H}`} style={{ width: '100%', height: 145, display: 'block' }}>
          {/* Band 1: Reactive Near Field */}
          <rect x={padL} y={axisY - 22} width={Math.max(2, reactiveEndX - padL)} height={34} fill="var(--c-reactive)" opacity={0.22} rx={3} />
          {/* Band 2: Fresnel (hidden if electrically small!) */}
          {!z.isElectricallySmall && farStartX > reactiveEndX + 2 && (
            <rect x={reactiveEndX} y={axisY - 22} width={farStartX - reactiveEndX} height={34} fill="var(--c-medium-2)" opacity={0.45} />
          )}
          {/* Band 3: Far Field */}
          <rect x={farStartX} y={axisY - 22} width={Math.max(2, W - padR - farStartX)} height={34} fill="var(--c-beam)" opacity={0.22} rx={3} />

          {/* Antenna silhouette at left */}
          <g transform={`translate(${padL + 6}, ${axisY - 5})`}>
            <line x1={0} y1={-12} x2={0} y2={12} stroke="var(--c-current)" strokeWidth={2.5} />
            <circle cx={0} cy={0} r={3} fill="var(--c-current)" />
          </g>

          {/* Decade ticks */}
          {[
            { m: 1e-3, lb: '1 mm' },
            { m: 1e-2, lb: '1 cm' },
            { m: 1e-1, lb: '10 cm' },
            { m: 1, lb: '1 m' },
            { m: 10, lb: '10 m' },
            { m: 100, lb: '100 m' },
            { m: 1e3, lb: '1 km' },
            { m: 1e4, lb: '10 km' },
            { m: 1e5, lb: '100 km' },
            { m: 1e6, lb: '1000 km' },
          ].map((t) => {
            const x = dToX(t.m);
            return (
              <g key={t.lb}>
                <line x1={x} y1={axisY + 12} x2={x} y2={axisY + 18} stroke="var(--c-ink3)" />
                <text x={x} y={axisY + 32} textAnchor="middle" fontSize={10} fill="var(--c-ink3)" fontFamily="var(--f-mono)">
                  {t.lb}
                </text>
              </g>
            );
          })}

          {/* Reactive boundary marker */}
          <line x1={reactiveEndX} y1={axisY - 34} x2={reactiveEndX} y2={axisY + 14} stroke="var(--c-reactive)" strokeWidth={2} />
          <text
            x={Math.min(W - 140, Math.max(padL + 6, reactiveEndX))}
            y={axisY - 40}
            textAnchor="middle"
            fontSize={10.5}
            fontWeight={600}
            fill="var(--c-reactive)"
            fontFamily="var(--f-mono)"
          >
            {z.isElectricallySmall ? `λ/2π = ${formatDistanceM(z.rcM)}` : `R₁ = ${formatDistanceM(z.r1M)}`}
          </text>

          {/* Far-field boundary marker */}
          <line x1={farStartX} y1={axisY - 34} x2={farStartX} y2={axisY + 14} stroke="var(--c-beam)" strokeWidth={2.2} />
          <text
            x={Math.min(W - 90, Math.max(reactiveEndX + 86, farStartX))}
            y={axisY - 54}
            textAnchor="middle"
            fontSize={11}
            fontWeight={700}
            fill="var(--c-beam)"
            fontFamily="var(--f-mono)"
          >
            远场起点 = {formatDistanceM(z.farStartM)}
          </text>

              <g transform={`translate(${dToX(rangeM)} ${axisY+12})`} fill="var(--c-copper)">
                <path d="M0 0l-5 8h10Z" />
                <text y="41" textAnchor="middle" fontSize="12">测距 {rangeM} m</text>
              </g>
          {/* Zone names inside bands */}
          <text x={Math.max(padL + 36, (padL + reactiveEndX) / 2)} y={axisY - 1} textAnchor="middle" fontSize={10.5} fill="var(--c-ink)">
            感应近场
          </text>
          {!z.isElectricallySmall && farStartX - reactiveEndX > 60 && (
            <text x={(reactiveEndX + farStartX) / 2} y={axisY - 1} textAnchor="middle" fontSize={10.5} fill="var(--c-ink)">
              菲涅耳区
            </text>
          )}
          <text x={Math.min(W - 55, (farStartX + W - padR) / 2)} y={axisY - 1} textAnchor="middle" fontSize={10.5} fill="var(--c-ink)">
            远场（夫琅禾费）
          </text>
        </svg>

        {z.isElectricallySmall && (
          <div style={{ marginTop: 6, padding: '8px 10px', borderRadius: 6, background: 'color-mix(in srgb, var(--c-warn) 10%, var(--c-panel))', border: '1px solid var(--c-warn)', fontSize: 12.5 }}>
            <strong>电小天线注意事项（M7）：</strong>当前 D_a/λ = {z.daOverLambda.toFixed(4)} &lt; 0.1，公式 2D_a²/λ = {formatDistanceM(z.r2M)} 已失去物理意义（小于 λ/2π = {formatDistanceM(z.rcM)}）！系统自动隐藏菲涅耳带，改以 λ/2π 划分感应近场，并以三判据最大值 max(2D_a²/λ, 1.6λ, 5D_a) = <strong>{formatDistanceM(z.farStartM)}</strong> 作为远场起点。
          </div>
        )}
      </div>

      {/* Controls + 3 criterion cards */}
      <div className="sbx-c" style={{ display: 'grid', gap: 12 }}>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: 12 }}>
          <label className="sl" data-tok="geom">
            <span className="lb">
              <span>天线最大口径尺寸 D_a（对数）</span>
              <b className="num">{formatDistanceM(daM)}</b>
            </span>
            <input
              type="range"
              min={0}
              max={1}
              step={0.002}
              value={daSlider}
              onChange={(e) => setDaM(Math.pow(10, -3 + parseFloat(e.target.value) * (Math.log10(500) + 3)))}
            />
          </label>
          <label className="sl" data-tok="phase">
            <span className="lb">
              <span>工作频率 f（λ = {formatDistanceM(z.lambdaM)}）</span>
              <b className="num">{fmtFreq(freqHz)}</b>
            </span>
            <input
              type="range"
              min={0}
              max={1}
              step={0.002}
              value={fSlider}
              onChange={(e) => setFreqHz(Math.pow(10, 4 + parseFloat(e.target.value) * (Math.log10(300e9) - 4)))}
            />
          </label>
        </div>

        {/* Three criterion cards */}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(190px, 1fr))', gap: 10 }}>
          {[
            {
              key: 'phase_2D2',
              title: '判据 ① 相位一致性 2D_a²/λ',
              val: formatDistanceM(z.r2M),
              desc: '限制边缘二次相位差 ≤ 22.5°（A4）',
            },
            {
              key: 'induction_1.6lam',
              title: '判据 ② 感应项残余 1.6λ',
              val: formatDistanceM(z.rLambdaM),
              desc: '保证 kr ≥ 10，1/(kr) ≤ 0.1（A3）',
            },
            {
              key: 'amp_5D',
              title: '判据 ③ 幅度一致性 5D_a',
              val: formatDistanceM(z.rDM),
              desc: '限制不同源点的幅度加权差异（A8）',
            },
          ].map((c) => {
            const win = z.governingCriterion === c.key;
            return (
              <div
                key={c.key}
                style={{
                  padding: '9px 11px',
                  borderRadius: 6,
                  border: `1.5px solid ${win ? 'var(--c-beam)' : 'var(--c-rule)'}`,
                  background: win ? 'color-mix(in srgb, var(--c-beam) 8%, var(--c-panel))' : 'var(--c-sunk)',
                }}
              >
                <div style={{ fontSize: 11.5, color: 'var(--c-ink2)', display: 'flex', justifyContent: 'space-between' }}>
                  <span>{c.title}</span>
                  {win && <span style={{ color: 'var(--c-beam)', fontWeight: 700 }}>主导</span>}
                </div>
                <div className="num" style={{ fontSize: 17, fontWeight: 700, margin: '3px 0', color: win ? 'var(--c-beam)' : 'var(--c-ink)' }}>
                  {c.val}
                </div>
                <div style={{ fontSize: 11, color: 'var(--c-ink3)' }}>{c.desc}</div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
      </MathProse>
  );
}
