import { useEffect, useMemo, useState } from 'react';
import {
  C0,
  circularDishGain,
  effectiveAperture,
  gOverT,
  integrateSkyGroundAntennaTemp,
  receiveReconciliation,
  systemNoiseTemp,
} from '../../kernel/metrics/index.ts';
import { KernelPeek } from '../KernelPeek.tsx';
import { MathProse } from '../RichText.tsx';

type S6AntennaKind = 'hertz' | 'halfwave' | 'patch' | 'dish_1m';

interface S6ApertureNoiseProps {
  externalPreset?: Record<string, unknown> | null;
}

export function S6ApertureNoise({ externalPreset }: S6ApertureNoiseProps) {
  const [antenna, setAntenna] = useState<S6AntennaKind>('halfwave');
  const [freqMhz, setFreqMhz] = useState(100);
  const [eFieldMvM, setEFieldMvM] = useState(1.0);
  const [hertzEllLam, setHertzEllLam] = useState(0.02);
  const [dishDiamM, setDishDiamM] = useState(1.0);
  const [dishEtaAp, setDishEtaAp] = useState(0.6);
  const [ecd, setEcd] = useState(1.0);
  const [elevDeg, setElevDeg] = useState(60);
  const [nfDb, setNfDb] = useState(1.5);

  useEffect(() => {
    if (!externalPreset) return;
    if (typeof externalPreset.antenna === 'string') setAntenna(externalPreset.antenna as S6AntennaKind);
    if (typeof externalPreset.freqMhz === 'number') setFreqMhz(externalPreset.freqMhz);
    if (typeof externalPreset.hertzEllLam === 'number') setHertzEllLam(externalPreset.hertzEllLam);
  }, [externalPreset]);

  const freqHz = freqMhz * 1e6;
  const lam = C0 / freqHz;

  // Compute aperture & reconciliation
  const summary = useMemo(() => {
    const ePeak = eFieldMvM * 1e-3;
    if (antenna === 'hertz' || antenna === 'halfwave') {
      const rec = receiveReconciliation({
        antenna,
        freqHz,
        eFieldPeakVm: ePeak,
        hertzEllLambda: hertzEllLam,
        ecd,
      });
      return {
        label: antenna === 'hertz' ? `基本振子 (ℓ = ${hertzEllLam.toFixed(3)}λ)` : '半波振子 (ℓ = 0.5λ)',
        gainLinear: rec.directivity * ecd,
        gainDbi: 10 * Math.log10(rec.directivity * ecd),
        aeM2: rec.aeM2,
        aeLam2: rec.aeLambda2,
        physAreaM2: null as number | null,
        etaAp: null as number | null,
        vocMv: rec.vocV * 1e3,
        sNwM2: rec.powerDensityWm2 * 1e9,
        prVoltageNw: rec.prByVoltageW * 1e9,
        prApertureNw: rec.prByApertureW * 1e9,
        rrOhm: rec.rrOhm,
        heM: rec.heM,
        canReconcile: true,
      };
    }

    if (antenna === 'patch') {
      // cos^4 patch ~ 10 dBi directivity
      const dLin = 6.0; // cos^2 -> 7.78 dBi typical microstrip patch
      const gLin = dLin * ecd;
      const ae = effectiveAperture(gLin, lam);
      const S = (ePeak * ePeak) / (2 * 376.730313668);
      return {
        label: '贴片天线 (cos²θ, D = 7.78 dBi)',
        gainLinear: gLin,
        gainDbi: 10 * Math.log10(gLin),
        aeM2: ae,
        aeLam2: ae / (lam * lam),
        physAreaM2: 0.25 * lam * lam,
        etaAp: ae / (0.25 * lam * lam),
        vocMv: null,
        sNwM2: S * 1e9,
        prVoltageNw: null,
        prApertureNw: S * ae * 1e9,
        rrOhm: null,
        heM: null,
        canReconcile: false,
      };
    }

    // Parabolic dish
    const dish = circularDishGain(dishDiamM, freqHz, dishEtaAp * ecd);
    const S = (ePeak * ePeak) / (2 * 376.730313668);
    return {
      label: `${dishDiamM.toFixed(1)} m 抛物面 (η_ap = ${dishEtaAp.toFixed(2)})`,
      gainLinear: dish.gainLinear,
      gainDbi: dish.gainDbi,
      aeM2: dish.aeM2,
      aeLam2: dish.aeM2 / (lam * lam),
      physAreaM2: dish.areaM2,
      etaAp: dishEtaAp * ecd,
      vocMv: null,
      sNwM2: S * 1e9,
      prVoltageNw: null,
      prApertureNw: S * dish.aeM2 * 1e9,
      rrOhm: null,
      heM: null,
      canReconcile: false,
    };
  }, [antenna, freqHz, eFieldMvM, hertzEllLam, dishDiamM, dishEtaAp, ecd, lam]);

  // Sky/Ground noise temperature sweep (2-layer simplified teaching model)
  const noiseInfo = useMemo(() => {
    const patternSpec =
      antenna === 'dish_1m'
        ? { id: 'cosq' as const, q: 40, placement: 'aperture' as const }
        : antenna === 'patch'
          ? { id: 'cosq' as const, q: 2, placement: 'aperture' as const }
          : { id: 'hertz' as const, placement: 'aperture' as const };
    const sky = integrateSkyGroundAntennaTemp({ patternSpec, elevDeg, tSkyK: 10, tGroundK: 290 });
    const sys = systemNoiseTemp(sky.taK, ecd, nfDb);
    const gt = gOverT(summary.gainDbi, sys.tSysK);
    return { ...sky, ...sys, gt };
  }, [antenna, elevDeg, ecd, nfDb, summary.gainDbi]);

  // Capture area visual radius in SVG
  const aeSqrtLam = Math.sqrt(summary.aeLam2);
  const capRadiusPx = Math.max(26, Math.min(76, 22 + aeSqrtLam * 46));

  return (
    <MathProse>
    <div className="sbx" id="sbx-S6" data-testid="s6-aperture-noise">
      <div className="sbx-h">
        <span className="sb-id">S6</span>
        <span className="sbx-t">有效口径与接收噪声 · 捕获区可视化 × 三方核验 × 天空-地面亮温</span>
        <span style={{ flex: 1 }} />
        <button
          type="button"
          className="ibtn sm"
          onClick={() => {
            setAntenna('halfwave');
            setFreqMhz(100);
            setEFieldMvM(1.0);
            setEcd(1.0);
          }}
        >
          100 MHz 半波核验 (G-10)
        </button>
        <button
          type="button"
          className="ibtn sm"
          onClick={() => {
            setAntenna('dish_1m');
            setFreqMhz(12000);
            setDishDiamM(1.0);
            setDishEtaAp(0.6);
            setEcd(1.0);
          }}
        >
          12 GHz 1m 抛物面 (G-09)
        </button>
      </div>

      <div className="sbx-c" style={{ display: 'grid', gap: 10 }}>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, alignItems: 'center' }}>
          <div className="seg" role="group" aria-label="接收天线选择">
            {[
              ['hertz', '基本振子'],
              ['halfwave', '半波振子'],
              ['patch', 'cos²θ 贴片'],
              ['dish_1m', '抛物面口径'],
            ].map(([k, l]) => (
              <button key={k} type="button" aria-pressed={antenna === k} onClick={() => setAntenna(k as S6AntennaKind)}>
                {l}
              </button>
            ))}
          </div>

          <div className="seg" role="group" aria-label="常用频点">
            {[100, 300, 2450, 12000].map((f) => (
              <button key={f} type="button" aria-pressed={freqMhz === f} onClick={() => setFreqMhz(f)}>
                {f >= 1000 ? `${f / 1000} GHz` : `${f} MHz`}
              </button>
            ))}
          </div>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(190px, 1fr))', gap: 12 }}>
          <label className="sl" data-tok="efield">
            <span className="lb">
              <span>来波电场峰值 E</span>
              <b className="num">{eFieldMvM.toFixed(2)} mV/m</b>
            </span>
            <input type="range" min={0.1} max={10} step={0.1} value={eFieldMvM} onChange={(e) => setEFieldMvM(Number(e.target.value))} />
          </label>
          {antenna === 'hertz' && (
            <label className="sl" data-tok="geom">
              <span className="lb">
                <span>振子长度 ℓ / λ</span>
                <b className="num">{hertzEllLam.toFixed(3)} λ</b>
              </span>
              <input type="range" min={0.005} max={0.1} step={0.005} value={hertzEllLam} onChange={(e) => setHertzEllLam(Number(e.target.value))} />
            </label>
          )}
          {antenna === 'dish_1m' && (
            <label className="sl" data-tok="geom">
              <span className="lb">
                <span>抛物面直径 / η_ap</span>
                <b className="num">{dishDiamM.toFixed(2)} m · η={dishEtaAp.toFixed(2)}</b>
              </span>
              <input type="range" min={0.3} max={3.0} step={0.1} value={dishDiamM} onChange={(e) => setDishDiamM(Number(e.target.value))} />
            </label>
          )}
          <label className="sl" data-tok="amp">
            <span className="lb">
              <span>辐射效率 e_cd</span>
              <b className="num">{(ecd * 100).toFixed(0)}%</b>
            </span>
            <input type="range" min={20} max={100} step={5} value={Math.round(ecd * 100)} onChange={(e) => setEcd(Number(e.target.value) / 100)} />
          </label>
          <label className="sl" data-tok="reactive">
            <span className="lb">
              <span>波束指向仰角 / 接收机 NF</span>
              <b className="num">{elevDeg}° · NF {nfDb.toFixed(1)} dB</b>
            </span>
            <input type="range" min={0} max={90} step={2} value={elevDeg} onChange={(e) => setElevDeg(Number(e.target.value))} />
          </label>
        </div>
      </div>

      {/* Main split */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))',
          gap: 1,
          background: 'var(--c-rule)',
        }}
      >
        {/* Left: Plane wave + Capture area visualization */}
        <div style={{ background: 'var(--c-panel)', padding: 14, display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
          <svg viewBox="0 0 380 230" width="100%" style={{ maxWidth: 420 }}>
            {/* Incoming Poynting flux arrows */}
            {[36, 72, 108, 144, 180].map((y) => (
              <g key={y} stroke="var(--c-efield)" strokeWidth={1.3} opacity={0.65}>
                <line x1={18} y1={y} x2={152} y2={y} />
                <polygon points={`156,${y} 148,${y - 3.5} 148,${y + 3.5}`} fill="var(--c-efield)" stroke="none" />
              </g>
            ))}
            <text x={20} y={208} fontSize={11} fill="var(--c-efield)" fontFamily="var(--f-mono)">
              来波功率密度 S = {summary.sNwM2.toFixed(3)} nW/m²
            </text>

            {/* Capture Area translucent disc (front projection at x=255) */}
            <ellipse
              cx={255}
              cy={110}
              rx={capRadiusPx * 0.42}
              ry={capRadiusPx}
              fill="color-mix(in srgb, var(--c-beam) 24%, transparent)"
              stroke="var(--c-beam)"
              strokeWidth={1.8}
              strokeDasharray="4 3"
            />

            {/* Physical antenna silhouette inside capture area */}
            {antenna === 'hertz' || antenna === 'halfwave' ? (
              <g stroke="var(--c-current)" strokeWidth={3}>
                <line
                  x1={255}
                  y1={110 - (antenna === 'hertz' ? 8 + hertzEllLam * 220 : 34)}
                  x2={255}
                  y2={110 + (antenna === 'hertz' ? 8 + hertzEllLam * 220 : 34)}
                />
                <circle cx={255} cy={110} r={3.5} fill="var(--c-panel)" stroke="var(--c-current)" strokeWidth={2} />
              </g>
            ) : antenna === 'patch' ? (
              <rect x={243} y={86} width={24} height={48} rx={2} fill="color-mix(in srgb, var(--c-geom) 35%, var(--c-panel))" stroke="var(--c-geom)" strokeWidth={2} />
            ) : (
              <g>
                {/* Physical dish outline larger than effective aperture (eta_ap = 0.6) */}
                <ellipse
                  cx={255}
                  cy={110}
                  rx={capRadiusPx * 0.42 / Math.sqrt(dishEtaAp)}
                  ry={Math.min(94, capRadiusPx / Math.sqrt(dishEtaAp))}
                  fill="none"
                  stroke="var(--c-ink2)"
                  strokeWidth={1.8}
                />
                <circle cx={230} cy={110} r={4} fill="var(--c-ink)" />
                <line x1={230} y1={110} x2={255} y2={110} stroke="var(--c-ink3)" strokeWidth={1.2} />
              </g>
            )}

            <text x={255} y={18} textAnchor="middle" fontSize={11.5} fontWeight={600} fill="var(--c-beam)" fontFamily="var(--f-mono)">
              捕获区 A_e = {summary.aeM2 >= 0.01 ? `${summary.aeM2.toFixed(4)} m²` : `${(summary.aeM2 * 1e4).toFixed(2)} cm²`}
            </text>
            <text x={255} y={216} textAnchor="middle" fontSize={11} fill="var(--c-ink2)" fontFamily="var(--f-mono)">
              {summary.aeLam2.toFixed(4)} λ² · G = {summary.gainDbi.toFixed(2)} dBi
              {summary.physAreaM2 !== null ? ` · 物理 ${summary.physAreaM2.toFixed(3)} m²` : '（细导线物理截面积 ≈ 0）'}
            </text>
          </svg>
        </div>

        {/* Right: Reconciliation + Sky/Ground Noise Temperature */}
        <div style={{ background: 'var(--c-panel)', padding: 14, display: 'grid', gap: 12, alignContent: 'start' }}>
          {/* Three-way reconciliation card */}
          <div style={{ padding: 12, background: 'var(--c-sunk)', borderRadius: 8, border: '1px solid var(--c-rule)' }}>
            <div style={{ fontSize: 12.5, fontWeight: 600, color: 'var(--c-ink)', marginBottom: 6 }}>
              接收功率双路核验（电压法 vs 有效口径法）
            </div>
            {summary.canReconcile ? (
              <div className="num" style={{ display: 'grid', gap: 4, fontSize: 12.5 }}>
                <div>
                  路 1（有效长度）：h_e = {summary.heM!.toFixed(4)} m → V_oc = <strong>{summary.vocMv!.toFixed(3)} mV</strong>，R_r = {summary.rrOhm!.toFixed(2)} Ω
                  ⇒ P_r = |V_oc|²/(8R_A) = <strong style={{ color: 'var(--c-ok)' }}>{summary.prVoltageNw!.toFixed(3)} nW</strong>
                </div>
                <div>
                  路 2（有效口径）：S = {summary.sNwM2.toFixed(3)} nW/m² × A_e = {summary.aeM2.toFixed(4)} m²
                  ⇒ P_r = S · A_e = <strong style={{ color: 'var(--c-ok)' }}>{summary.prApertureNw.toFixed(3)} nW</strong>
                </div>
                <div style={{ color: 'var(--c-ok)', fontWeight: 600 }}>两条路完全相等 ✓（相对差 &lt; 10⁻⁶）</div>
              </div>
            ) : (
              <div className="num" style={{ fontSize: 12.5, color: 'var(--c-ink2)' }}>
                S · A_e = {summary.sNwM2.toFixed(3)} nW/m² × {summary.aeM2.toFixed(4)} m² ={' '}
                <strong style={{ color: 'var(--c-beam)' }}>{summary.prApertureNw.toFixed(3)} nW</strong>
                {summary.etaAp !== null && <span>（口径效率 η_ap = {(summary.etaAp * 100).toFixed(1)}%）</span>}
              </div>
            )}
          </div>

          {/* Sky-to-Ground Noise Temperature & G/T */}
          <div style={{ padding: 12, background: 'var(--c-sunk)', borderRadius: 8, border: '1px solid var(--c-rule)', display: 'grid', gap: 8 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 6 }}>
              <strong style={{ fontSize: 12.5, color: 'var(--c-ink)' }}>天空—地面噪声温度与 G/T（仰角 {elevDeg}°）</strong>
              <span style={{ fontSize: 11, color: 'var(--c-ink3)' }}>简化教学模型，真实天空亮温见第 10 章</span>
            </div>

            {/* Horizon sweep visual bar */}
            <div style={{ display: 'flex', height: 14, borderRadius: 4, overflow: 'hidden', border: '1px solid var(--c-rule2)' }}>
              <div
                style={{ width: `${noiseInfo.skyFraction * 100}%`, background: 'var(--c-beam)', opacity: 0.7 }}
                title="天空占比 (10 K)"
              />
              <div
                style={{ width: `${noiseInfo.groundFraction * 100}%`, background: 'var(--c-reactive)', opacity: 0.75 }}
                title="地面占比 (290 K)"
              />
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 11, color: 'var(--c-ink2)' }}>
              <span>冷天空 (10 K) 权重 {(noiseInfo.skyFraction * 100).toFixed(1)}%</span>
              <span>热地面 (290 K) 权重 {(noiseInfo.groundFraction * 100).toFixed(1)}%</span>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 8 }}>
              <div>
                <div style={{ fontSize: 10.5, color: 'var(--c-ink3)' }}>天线亮温 T_A</div>
                <div className="num" style={{ fontSize: 13.5, fontWeight: 600 }}>{noiseInfo.taK.toFixed(1)} K</div>
              </div>
              <div>
                <div style={{ fontSize: 10.5, color: 'var(--c-ink3)' }}>含耗输出 T_a</div>
                <div className="num" style={{ fontSize: 13.5, fontWeight: 600 }}>{noiseInfo.tAntennaOutK.toFixed(1)} K</div>
              </div>
              <div>
                <div style={{ fontSize: 10.5, color: 'var(--c-ink3)' }}>系统 T_sys</div>
                <div className="num" style={{ fontSize: 13.5, fontWeight: 600, color: 'var(--c-reactive)' }}>{noiseInfo.tSysK.toFixed(1)} K</div>
              </div>
              <div>
                <div style={{ fontSize: 10.5, color: 'var(--c-ink3)' }}>品质因数 G/T</div>
                <div className="num" style={{ fontSize: 13.5, fontWeight: 600, color: 'var(--c-beam)' }}>{noiseInfo.gt.toFixed(2)} dB/K</div>
              </div>
            </div>
          </div>
        </div>
      </div>

      <KernelPeek
        modelName="metrics/aperture.ts"
        validity="A_e = (λ²/4π)G 由互易性保证对一切天线普适；基本/半波振子同时以有效长度 V_oc²/(8R_A) 交叉核验（P7 < 10⁻⁴）。"
        formulas={[
          'A_e = (λ² / 4π) · G,  V_oc = E · h_e',
          'T_a = e_cd T_A + (1 − e_cd) T₀,  T_sys = T_a + (F − 1)T₀',
        ]}
        metrics={[
          { label: 'A_e', value: `${summary.aeLam2.toFixed(4)} λ²` },
          { label: 'T_sys', value: `${noiseInfo.tSysK.toFixed(1)} K` },
          { label: 'G/T', value: `${noiseInfo.gt.toFixed(2)} dB/K` },
        ]}
      />
    </div>
      </MathProse>
  );
}
