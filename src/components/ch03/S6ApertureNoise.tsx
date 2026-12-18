import { useEffect, useMemo, useState } from 'react';
import {
  C0,
  circularDishGain,
  effectiveAperture,
  ETA0,
  receiveReconciliation,
} from '../../kernel/metrics/index.ts';
import { KernelPeek } from '../KernelPeek.tsx';
import { MathProse } from '../RichText.tsx';

import { isThreeMetreProbe, probeField, probeMHz } from './readingConditions.ts';
import { usePreviousSetup } from './usePreviousSetup.ts';
const powerText = (n: number) => n >= 1e4 ? (n / 1e6).toFixed(4) + ' mW' : n.toPrecision(5) + ' nW';

type S6AntennaKind = 'hertz' | 'halfwave' | 'patch' | 'dish_1m';

interface S6ApertureNoiseProps {
  externalPreset?: Record<string, unknown> | null;
}

export function S6ApertureNoise({ externalPreset }: S6ApertureNoiseProps) {
  const [antenna, setAntenna] = useState<S6AntennaKind>('hertz');
  const [freqMhz, setFreqMhz] = useState(probeMHz);
  const [eFieldMvM, setEFieldMvM] = useState(probeField);
  const [hertzEllLam, setHertzEllLam] = useState(0.02);
  const [dishDiamM, setDishDiamM] = useState(1.0);
  const [dishEtaAp, setDishEtaAp] = useState(0.6);
  const [ecd, setEcd] = useState(1.0);
  const [tilt, setTilt] = useState(0);
  const { previous, remember } = usePreviousSetup(externalPreset, {
    antenna, freqMhz, eFieldMvM, hertzEllLam, dishDiamM, dishEtaAp, ecd, tilt,
  });
  const atProbe = isThreeMetreProbe(antenna, freqMhz, eFieldMvM, hertzEllLam);
  const plf = tilt === 90 ? 0 : Math.cos(tilt * Math.PI / 180) ** 2;

  useEffect(() => {
    if (!externalPreset) return;
    setTilt(0);
    setEcd(typeof externalPreset.ecd === 'number' ? externalPreset.ecd : 1);
    const probe = externalPreset.antenna === 'hertz' && externalPreset.freqMhz === undefined;
    setEFieldMvM(typeof externalPreset.eFieldMvM === 'number' ? externalPreset.eFieldMvM : probe ? probeField : 1);
    if (probe) {
      setFreqMhz(probeMHz);
      setHertzEllLam(.02);
    }
    if (externalPreset.antenna === 'dish_1m') {
      setFreqMhz(12000);
      setDishDiamM(1);
      setDishEtaAp(.6);
    }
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
        ecd, plf,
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
        relDiff: rec.relDiff,
        rrOhm: rec.rrOhm,
        heM: rec.heM,
        canReconcile: true,
      };
    }

    if (antenna === 'patch') {
      const dLin = 6.0;
      const gLin = dLin * ecd;
      const ae = effectiveAperture(gLin, lam);
      const S = (ePeak * ePeak) / (2 * ETA0);
      return {
        label: '贴片天线 (cos²θ, D = 7.78 dBi)',
        gainLinear: gLin,
        gainDbi: 10 * Math.log10(gLin),
        aeM2: ae,
        aeLam2: ae / (lam * lam),
        physAreaM2: null,
        etaAp: null,
        vocMv: null,
        sNwM2: S * 1e9,
        prVoltageNw: null,
        prApertureNw: S * ae * plf * 1e9,
        rrOhm: null,
        heM: null,
        canReconcile: false,
      };
    }

    // Parabolic dish
    const dish = circularDishGain(dishDiamM, freqHz, dishEtaAp * ecd);
    const S = (ePeak * ePeak) / (2 * ETA0);
    return {
      label: `${dishDiamM.toFixed(1)} m 抛物面 (η₀ = ${dishEtaAp.toFixed(2)})`,
      gainLinear: dish.gainLinear,
      gainDbi: dish.gainDbi,
      aeM2: dish.aeM2,
      aeLam2: dish.aeM2 / (lam * lam),
      physAreaM2: dish.areaM2,
      etaAp: dishEtaAp * ecd,
      vocMv: null,
      sNwM2: S * 1e9,
      prVoltageNw: null,
      prApertureNw: S * dish.aeM2 * plf * 1e9,
      rrOhm: null,
      heM: null,
      canReconcile: false,
    };
  }, [antenna, freqHz, eFieldMvM, hertzEllLam, dishDiamM, dishEtaAp, ecd, lam, plf]);

  // Capture area visual radius in SVG
  const aeSqrtLam = Math.sqrt(summary.aeLam2);
  const capRadiusPx = antenna === 'dish_1m' ? 82 * Math.sqrt(dishEtaAp * ecd) : Math.max(26, Math.min(76, 22 + aeSqrtLam * 46));

  return (
    <MathProse>
    <div className="sbx" id="sbx-S6" data-testid="s6-aperture-noise">
      <div className="sbx-h">
        <span className="sb-id">S6</span>
        <span className="sbx-t">同一来波，分别从电压和能流计算可用功率</span>
        <span style={{ flex: 1 }} />
        <button type="button" className="ibtn sm" onClick={() => {
          if (!atProbe || ecd !== 1 || tilt !== 0) remember();
          setAntenna('hertz'); setHertzEllLam(.02); setFreqMhz(probeMHz);
          setEFieldMvM(probeField); setEcd(1); setTilt(0);
        }}>复现三米实验</button>
        {previous && <button type="button" className="ibtn sm" onClick={() => {
          remember(); setAntenna(previous.antenna); setFreqMhz(previous.freqMhz); setEFieldMvM(previous.eFieldMvM);
          setHertzEllLam(previous.hertzEllLam); setDishDiamM(previous.dishDiamM); setDishEtaAp(previous.dishEtaAp);
          setEcd(previous.ecd); setTilt(previous.tilt);
        }}>换回上一组 · {({hertz: '基本振子', halfwave: '半波振子', patch: '贴片', dish_1m: '抛物面'})[previous.antenna]}
         　{Number(previous.freqMhz.toFixed(2))} MHz</button>}
        <button
          type="button"
          className="ibtn sm"
          onClick={() => {
            setAntenna('halfwave');
            setFreqMhz(100);
            setEFieldMvM(1.0);
            setEcd(1.0); setTilt(0);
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
            setEFieldMvM(1);
            setDishDiamM(1.0);
            setDishEtaAp(0.6);
            setEcd(1.0); setTilt(0);
          }}
        >
          12 GHz 抛物面 · 1 m（G-09）
        </button>
      </div>

      {!atProbe &&
        <div className="m3-start">
          <span>{summary.canReconcile ? '两种算法按当前尺寸、频率和场强计算。' : '这个模型只给出有效面积法的结果。'}
            点「复现三米实验」可换回 2 cm 基本振子与三米处的来波，再用两种算法比较半功率。
          </span>
        </div>}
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
            {[probeMHz, 100, 300, 2450, 12000].map((f) => (
              <button key={f} type="button" aria-pressed={freqMhz === f} onClick={() => setFreqMhz(f)}>
                {f === probeMHz ? 'λ = 1 m' : f >= 1000 ? `${f / 1000} GHz` : `${f} MHz`}
              </button>
            ))}
          </div>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(190px, 1fr))', gap: 12 }}>
          <label className="sl" data-tok="efield">
            <span className="lb">
              <span>来波场幅 E（对数调节）</span>
              <b className="num">{eFieldMvM.toFixed(2)} mV/m</b>
            </span>
            <input type="range" aria-label="来波电场峰值，按对数调节" min={-1} max={3.2} step="any" value={Math.log10(eFieldMvM)} aria-valuetext={eFieldMvM.toFixed(2) + " mV/m"} onChange={(e) => setEFieldMvM(10 ** Number(e.target.value))} />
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
                <span>抛物面直径 / 无耗口径效率</span>
                <b className="num">{dishDiamM.toFixed(2)} m · η₀={dishEtaAp.toFixed(2)}</b>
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
          <label className="sl">
            <span className="lb"><span>线极化夹角 ψ</span><b>{tilt}°</b></span>
            <input aria-label="接收核验极化夹角" type="range" min="0" max="90" step="5" value={tilt} onChange={e => setTilt(+e.target.value)} />
          </label>
        </div>
        <p>来波始终正对天线的最大接收方向，负载共轭匹配。用 45° 核对半功率，再将夹角归零、效率调到 50%，两次有效面积相同吗？</p>
        <div className="gauge-choices" role="group" aria-label="在同一来波下比较极化与效率">
          {[[0, 1, '对准 · 无耗'], [45, 1, '偏转 45° · 无耗'], [0, .5, '对准 · 效率 50%']].map(([psi, efficiency, text]) =>
            <button key={text} type="button" className="ibtn sm" aria-pressed={tilt === psi && ecd === efficiency}
              onClick={() => { setEcd(+efficiency); setTilt(+psi); }}>{text}</button>)}
          <button type="button" className="ibtn sm" onClick={() => {
            setAntenna('hertz'); setHertzEllLam(.02); setFreqMhz(300); setTilt(0); setEcd(.8); setEFieldMvM(10);
          }}>推导算例 · 300 MHz，10 mV/m</button>
        </div>
        {atProbe && <div className="m3-start" data-no-math="true">
          <output>开路电压 {summary.vocMv!.toFixed(2)} mV　输入电阻 {(summary.rrOhm!/ecd).toFixed(4)} Ω
           　有效面积 {summary.aeM2.toFixed(4)} m²</output>
          <span>接上共轭匹配负载，电压法得 {powerText(summary.prVoltageNw!)}，能流法得 {powerText(summary.prApertureNw)}。</span>
          {tilt === 45 && ecd === 1 && <span>电压降为原来的 70.7%。电压取平方，负载得到一半功率。</span>}
          {tilt === 0 && ecd === .5 && <span>电压仍与无耗时相同。损耗使输入电阻加倍，负载也只得到一半功率。</span>}
        </div>}
        {antenna === 'dish_1m' && <p>总口径效率等于无耗口径效率与辐射效率之积。此模型用于直径远大于波长的反射面。{dishDiamM / lam < 5 && '当前口径不足 5 个波长，数值只供公式演示。'}</p>}
      </div>

      {/* Main split */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 310px), 1fr))',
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
            <text x={20} y={195} fontSize={11} fill="var(--c-efield)" fontFamily="var(--f-mono)">
              S = {powerText(summary.sNwM2)}/m²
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
                  ry={Math.min(94, capRadiusPx / Math.sqrt(dishEtaAp * ecd))}
                  fill="none"
                  stroke="var(--c-ink2)"
                  strokeWidth={1.8}
                />
                <circle cx={230} cy={110} r={4} fill="var(--c-ink)" />
                <line x1={230} y1={110} x2={255} y2={110} stroke="var(--c-ink3)" strokeWidth={1.2} />
              </g>
            )}

            <text x={255} y={18} textAnchor="middle" fontSize={11.5} fontWeight={600} fill="var(--c-beam)" fontFamily="var(--f-mono)">
              等效面积 A_e = {summary.aeM2 >= 0.01 ? `${summary.aeM2.toFixed(4)} m²` : `${(summary.aeM2 * 1e4).toFixed(2)} cm²`}
            </text>
            <text x={190} y={222} textAnchor="middle" fontSize={11} fill="var(--c-ink2)" fontFamily="var(--f-mono)">
              {summary.aeLam2.toFixed(4)} λ² · G = {summary.gainDbi.toFixed(2)} dBi
              {summary.physAreaM2 !== null ? ` · 物理 ${summary.physAreaM2.toFixed(3)} m²` : ''}
            </text>
          </svg>
        </div>

        <div className="m3-receive" aria-live="polite" data-no-math="true">
          <b>{summary.label}</b>
          <span>极化因子 PLF = {plf.toFixed(3)}　·　辐射效率 {(100 * ecd).toFixed(0)}%</span>
          {summary.canReconcile && <>
            <b>① 从开路电压求</b>
            <span>有效长度 {summary.heM!.toPrecision(4)} m，开路电压峰值 {summary.vocMv!.toPrecision(4)} mV</span>
            <span>辐射电阻 {summary.rrOhm!.toFixed(4)} Ω，输入电阻 R<sub>A</sub> = {(summary.rrOhm! / ecd).toFixed(4)} Ω</span>
            <strong>|V<sub>oc</sub>|² / (8R<sub>A</sub>) = {powerText(summary.prVoltageNw!)}</strong>
          </>}
          <b>{summary.canReconcile && '② '}从能流密度求</b>
          <span>{powerText(summary.sNwM2)}/m² × {summary.aeM2.toPrecision(4)} m² × {plf.toFixed(3)}</span>
          <strong>S × A<sub>e</sub> × PLF = {powerText(summary.prApertureNw)}</strong>
          {summary.canReconcile && <span>{plf === 0 ? '正交时两种算法都给出零。' : summary.relDiff! < 1e-12 ? '两种算法一致，相对差小于 10⁻¹²。' :
            '两种算法的相对差为 ' + summary.relDiff!.toExponential(2) + '。'}</span>}
          {((tilt === 45 && ecd === 1) || (tilt === 0 && ecd === .5)) && <span>{tilt === 45
            ? '转动只改变电场投影，按极化对准定义的有效面积保持不变。'
            : '天线内部有一半功率变成热，普通增益和有效面积都减半。'}</span>}
          {summary.etaAp !== null && <span>总口径效率 {(summary.etaAp * 100).toFixed(1)}%</span>}
        </div>
      </div>
      <KernelPeek
        modelName="metrics/aperture.ts"
        validity="互易天线、平面波、共轭匹配。电压取相量峰值，PLF 已含在电压投影中。图中的等效面积仅为示意。"
        formulas={['A_e = (λ² / 4π) · G', 'V_oc = E · h_e', 'R_A = R_r / e_cd']}
        metrics={[{ label: 'A_e', value: summary.aeLam2.toFixed(4) + ' λ²' }]}
      />
    </div>
    </MathProse>
  );
}
