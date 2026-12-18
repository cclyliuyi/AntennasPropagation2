import { useMemo, useState } from 'react';
import {
  C0,
  ruzeEfficiency,
  ruzeLossDb,
  ruzePeakFreqGhz,
  dishGainWithRuze,
  blockageEfficiency,
  ruzeMonteCarlo,
  computeAperture2D,
} from '../../kernel/index.ts';
import { EfficiencyChain, EfficiencyRing } from './EfficiencyChain.tsx';
import { MathProse } from '../RichText.tsx';

export interface S5ToleranceState {
  diameterM: number;
  etaSpill: number;
  etaIllum: number;
  etaPhase: number;
  etaOhmic: number;
  epsMm: number;
  freqGhz: number;
  blockRatio: number; // d / Da
  showMonteCarlo: boolean; // A4 toggle
}

// The configured errors stay on the sliders while temporarily excluded from the calculation.
export function appliedErrors(
  state: Pick<S5ToleranceState, 'epsMm' | 'blockRatio'>,
  enabled: Record<string, boolean>,
) {
  return { epsMm: enabled.ruze ? state.epsMm : 0, blockRatio: enabled.block ? state.blockRatio : 0 };
}

interface S5ToleranceBlockageProps {
  state: S5ToleranceState;
  onChange: (next: Partial<S5ToleranceState>) => void;
  s4EtaSpill: number;
  s4EtaIllum: number;
}

export function S5ToleranceBlockage({
  state,
  onChange,
  s4EtaSpill,
  s4EtaIllum,
}: S5ToleranceBlockageProps) {
  const [enabledMap, setEnabledMap] = useState<Record<string, boolean>>({
    spill: true,
    illum: true,
    phase: true,
    block: true,
    ruze: true,
    ohmic: true,
  });

  const lambdaMm = (C0 / (state.freqGhz * 1e9)) * 1e3;
  const { epsMm, blockRatio } = appliedErrors(state, enabledMap);
  const epsOverLambda = epsMm / lambdaMm;
  const etaRuze = ruzeEfficiency(epsMm, state.freqGhz);
  const lossRuzeDb = ruzeLossDb(epsMm, state.freqGhz);
  const fPeakGhz = ruzePeakFreqGhz(epsMm);
  const blk = blockageEfficiency(blockRatio);

  const areaLimitDbi = 10 * Math.log10(Math.pow((Math.PI * state.diameterM) / (lambdaMm * 1e-3), 2));

  const rings: EfficiencyRing[] = [
    { id: 'spill', label: '溢漏', symbol: 'η_s', eta: state.etaSpill, color: 'var(--c-warn)', enabled: enabledMap.spill, note: '越过反射面边缘' },
    { id: 'illum', label: '照射', symbol: 'η_t', eta: state.etaIllum, color: 'var(--c-amp)', enabled: enabledMap.illum, note: '口面锥削' },
    { id: 'phase', label: '相位', symbol: 'η_φ', eta: state.etaPhase, color: 'var(--c-phase)', enabled: enabledMap.phase, note: '离焦/相差' },
    { id: 'block', label: '遮挡', symbol: 'η_b', eta: blk.etaB, color: 'var(--c-geom)', enabled: enabledMap.block, note: `d/Dₐ=${(blockRatio * 100).toFixed(0)}%` },
    { id: 'ruze', label: '公差', symbol: 'η_R', eta: etaRuze, modelLossDb: lossRuzeDb, color: 'var(--c-copper)', enabled: enabledMap.ruze, note: `ε=${epsMm.toFixed(2)} mm` },
    { id: 'ohmic', label: '欧姆', symbol: 'η_Ω', eta: state.etaOhmic, color: 'var(--c-ink3)', enabled: enabledMap.ohmic, note: '金属/馈线' },
  ];

  // Effective non-Ruze baseline efficiency for Ruze Gain vs Frequency curve
  const etaBaseline = useMemo(() => {
    let prod = 1;
    for (const r of rings) {
      if (r.id !== 'ruze' && r.enabled) prod *= r.eta;
    }
    return prod;
  }, [rings]);

  // Gain vs Frequency curve (1 GHz to 100 GHz log axis)
  const freqCurve = useMemo(() => {
    const pts: Array<{ f: number; idealDbi: number; actualDbi: number }> = [];
    const nPts = 64;
    for (let i = 0; i < nPts; i++) {
      const f = Math.pow(10, (2 * i) / (nPts - 1)); // 1 to 100 GHz
      const res = dishGainWithRuze(state.diameterM, etaBaseline, epsMm, f);
      pts.push({ f, idealDbi: res.idealDbi, actualDbi: res.actualDbi });
    }
    return pts;
  }, [state.diameterM, etaBaseline, epsMm]);

  // A4: 20-run seeded Monte Carlo band across 9 frequencies when toggled ON
  const mcBand = useMemo(() => {
    if (!state.showMonteCarlo || epsMm <= 0.01) return null;
    const sampleFreqs = [3, 6, 10, 15, 22, 30, 45, 65, 90];
    return sampleFreqs.map((f) => {
      const lamMm = (C0 / (f * 1e9)) * 1e3;
      const epsLam = epsMm / lamMm;
      const res = dishGainWithRuze(state.diameterM, etaBaseline, epsMm, f);
      const mc = ruzeMonteCarlo(12, epsLam, 0.8, 20, 101 + Math.round(f * 17), 32);
      return {
        f,
        hiDbi: res.idealDbi - mc.p10LossDb,
        loDbi: res.idealDbi - mc.p90LossDb,
        meanDbi: res.idealDbi - mc.meanLossDb,
      };
    });
  }, [state.showMonteCarlo, epsMm, state.diameterM, etaBaseline]);

  // A5: 2D FFT Numerical Blockage comparison (10λ circular aperture with & without central disk cutout)
  const blockageCompare = useMemo(() => {
    const baseCfg = {
      shape: 'circle' as const,
      aLambda: 10,
      bLambda: 10,
      ringInnerRatio: 0,
      taper: 'pedestal' as const,
      edgeDb: -11,
      tiltU0: 0,
      tiltV0: 0,
      defocusSx: 0,
      defocusSy: 0,
      randomCorrLambda: 0.8,
      randomSeed: 42,
      strutWidthLambda: 0,
      obliquityOn: false,
      ns: 64,
      nf: 256,
    };
    const clean = computeAperture2D({
      ...baseCfg,
      blockageRatio: 0,
      randomEpsLambda: 0,
    });
    const impaired = computeAperture2D({
      ...baseCfg,
      blockageRatio: blockRatio,
      randomEpsLambda: Math.min(0.1, epsOverLambda),
    });
    const gainDropDb =
      10 * Math.log10(Math.max(1e-6, clean.etaAp)) -
      10 * Math.log10(Math.max(1e-6, impaired.etaAp));
    return { clean, impaired, gainDropDb };
  }, [blockRatio, epsOverLambda]);

  // SVG plot helpers
  const w = 380;
  const h = 210;
  const pL = 42;
  const pR = 14;
  const pT = 16;
  const pB = 28;
  const pw = w - pL - pR;
  const ph = h - pT - pB;

  const yMax = Math.ceil((dishGainWithRuze(state.diameterM, etaBaseline, 0, 100).idealDbi + 2) / 10) * 10;
  const yMin = yMax - 50;
  const mapF = (f: number) => pL + (Math.log10(Math.max(1, Math.min(100, f))) / 2) * pw;
  const mapG = (g: number) => pT + ((yMax - Math.max(yMin, Math.min(yMax, g))) / (yMax - yMin)) * ph;

  const curPoint = dishGainWithRuze(state.diameterM, etaBaseline, epsMm, state.freqGhz);
  const roofTrial = state.freqGhz === 12 && state.diameterM === .65;
  const margin = curPoint.actualDbi - 36;
  const peakPoint = Number.isFinite(fPeakGhz) && fPeakGhz >= 1 && fPeakGhz <= 100
    ? dishGainWithRuze(state.diameterM, etaBaseline, epsMm, fPeakGhz)
    : null;

  return (
    <MathProse>
    <div className="sb" id="sb-S5">
      <div className="sb-head">
        <span className="sb-id">S5</span>
        <span className="sb-title">面形误差和遮挡会损失多少增益？</span>
        <span className="sp" />
        <button
          type="button"
          className="ibtn sm"
          onClick={() =>
            onChange({
              etaSpill: Number(s4EtaSpill.toFixed(4)),
              etaIllum: Number(s4EtaIllum.toFixed(4)),
            })
          }
        >
          仅对照 S4 当前照明
        </button>
      </div>

      <div style={{ padding: 14, display: 'flex', flexDirection: 'column', gap: 12 }}>
        <div className="ap6-actions">
          <span>只改面误差</span>
          {[.4,.8,1].map(v=><button type="button" key={v} aria-pressed={state.epsMm===v} onClick={()=>onChange({epsMm:v})}>{v.toFixed(2)} mm</button>)}
          <small>临时开关作用于本台的增益和曲线。采用方案时仍按滑块设定计入全部损耗。</small>
          {roofTrial && <span aria-live="polite">
            {rings.every(r => r.enabled) ? '屋顶方案' : '临时排除损耗，仅作对照'}　{curPoint.actualDbi.toFixed(2)} dBi，
            {margin < 0 ? '距 36 dBi 还差 ' + (-margin).toFixed(2) + ' dB。'
              : '高出 36 dBi ' + margin.toFixed(2) + ' dB。预留 0.50 dB 后' +
                (margin >= .5 ? '还剩 ' : '还差 ') + Math.abs(margin - .5).toFixed(2) + ' dB。'}
          </span>}
        </div>
        {/* Full 6-Ring Toggleable Efficiency Chain */}
        <EfficiencyChain
          title="完整六环口径效率连乘链（点击右侧勾选独立开关每一环损耗）"
          rings={rings}
          areaLimitDbi={areaLimitDbi}
          onToggleRing={(id) => setEnabledMap((prev) => ({ ...prev, [id]: !prev[id] }))}
        />

        {/* Two side-by-side analytical panels */}
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%,320px), 1fr))',
            gap: 12,
          }}
        >
          {/* Left: Gain vs Frequency Ruze Curve + Peak Marker + A4 Monte Carlo Band */}
          <div
            style={{
              border: '1px solid var(--c-rule)',
              borderRadius: 6,
              background: 'var(--c-paper)',
              padding: 10,
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 6, gap: 6, flexWrap: 'wrap' }}>
              <span style={{ fontSize: 12, fontWeight: 500, color: 'var(--c-ink)' }}>
                {enabledMap.ruze ? 'Ruze 增益随频率变化' : '已排除公差，实线与理想面曲线重合'}（Dₐ={state.diameterM.toFixed(2)} m，ε={epsMm.toFixed(2)} mm）
              </span>
              <label style={{ fontSize: 11, color: 'var(--c-ink2)', display: 'inline-flex', alignItems: 'center', gap: 4, cursor: 'pointer' }}>
                <input
                  type="checkbox"
                  disabled={epsMm <= .01}
                  checked={epsMm > .01 && state.showMonteCarlo}
                  onChange={(e) => onChange({ showMonteCarlo: e.target.checked })}
                />
                A4 蒙特卡洛 10–90% 误差带
              </label>
            </div>

            <svg viewBox={`0 0 ${w} ${h}`} style={{ width: '100%', height: 'auto', display: 'block' }}>
              {[0, 10, 20, 30, 40, 50].map((step) => {
                const g = yMin + step;
                if (g > yMax) return null;
                return (
                  <g key={g}>
                    <line x1={pL} y1={mapG(g)} x2={w - pR} y2={mapG(g)} stroke="var(--c-rule)" />
                    <text x={pL - 5} y={mapG(g) + 3.5} textAnchor="end" fontSize="9.5" fontFamily="var(--f-mono)" fill="var(--c-ink3)">
                      {g}
                    </text>
                  </g>
                );
              })}
              {[1, 3, 10, 30, 100].map((fTick) => (
                <g key={fTick}>
                  <line x1={mapF(fTick)} y1={pT} x2={mapF(fTick)} y2={h - pB} stroke="var(--c-rule)" strokeDasharray="2 3" />
                  <text x={mapF(fTick)} y={h - 8} textAnchor="middle" fontSize="9.5" fontFamily="var(--f-mono)" fill="var(--c-ink3)">
                    {fTick}G
                  </text>
                </g>
              ))}

              {/* A4 Monte Carlo statistical band */}
              {mcBand && (
                <path
                  d={`M${mcBand.map((b) => `${mapF(b.f).toFixed(1)},${mapG(b.hiDbi).toFixed(1)}`).join(' L')} L${[...mcBand]
                    .reverse()
                    .map((b) => `${mapF(b.f).toFixed(1)},${mapG(b.loDbi).toFixed(1)}`)
                    .join(' L')} Z`}
                  fill="color-mix(in srgb, var(--c-warn) 22%, transparent)"
                  stroke="none"
                />
              )}

              {/* Ideal G0 dashed line */}
              <path
                d={freqCurve
                  .map((pt, i) => `${i === 0 ? 'M' : 'L'}${mapF(pt.f).toFixed(1)},${mapG(pt.idealDbi).toFixed(1)}`)
                  .join(' ')}
                fill="none"
                stroke="var(--c-ink3)"
                strokeWidth={1.3}
                strokeDasharray="4 3"
              />

              {/* Actual Ruze solid curve */}
              <path
                d={freqCurve
                  .map((pt, i) => `${i === 0 ? 'M' : 'L'}${mapF(pt.f).toFixed(1)},${mapG(pt.actualDbi).toFixed(1)}`)
                  .join(' ')}
                fill="none"
                stroke="var(--c-beam)"
                strokeWidth={2.2}
              />

              {/* Peak frequency marker f_pk = c / (4*pi*eps) */}
              {peakPoint && (
                <g>
                  <line
                    x1={mapF(fPeakGhz)}
                    y1={mapG(peakPoint.actualDbi)}
                    x2={mapF(fPeakGhz)}
                    y2={h - pB}
                    stroke="var(--c-warn)"
                    strokeDasharray="3 2"
                  />
                  <circle cx={mapF(fPeakGhz)} cy={mapG(peakPoint.actualDbi)} r={4.5} fill="var(--c-warn)" />
                  <text
                    x={Math.min(w - 16, mapF(fPeakGhz) + 4)}
                    y={Math.max(pT + 12, mapG(peakPoint.actualDbi) - 6)}
                    textAnchor={mapF(fPeakGhz) > w - 120 ? 'end' : 'start'}
                    fontSize="10"
                    fontFamily="var(--f-mono)"
                    fill="var(--c-warn)"
                    fontWeight="600"
                  >
                    f_pk={fPeakGhz.toFixed(1)}GHz (−4.34dB)
                  </text>
                </g>
              )}

              {/* Current frequency cursor */}
              <circle
                cx={mapF(state.freqGhz)}
                cy={mapG(curPoint.actualDbi)}
                r={5}
                fill="var(--c-beam)"
                stroke="var(--c-paper)"
                strokeWidth={1.5}
              />
            </svg>

            <div className="num" style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', fontSize: 11, color: 'var(--c-ink2)', borderTop: '1px solid var(--c-rule)', paddingTop: 6 }}>
              <span>{state.freqGhz.toFixed(1)} GHz · {curPoint.actualDbi.toFixed(2)} dBi · ε/λ = {epsOverLambda.toFixed(4)}</span>
              {curPoint.actualDbi < yMin && <span>当前点低于纵轴下限，图中贴底显示。</span>}
              {epsOverLambda > .1 && <span>此处只看公式外推趋势。副瓣对照按 0.10λ 截限，不能据此验收。</span>}
              <span style={{ color: lossRuzeDb > 2 ? 'var(--c-warn)' : 'var(--c-ok)' }}>
                Ruze 损失 {lossRuzeDb.toFixed(2)} dB · {Number.isFinite(fPeakGhz) ? `f_pk = ${fPeakGhz.toFixed(2)} GHz` : '无折返'}
              </span>
            </div>
          </div>

          {/* Right: A5 2D FFT Numerical Blockage + Roughness Pattern Comparison */}
          <div
            style={{
              border: '1px solid var(--c-rule)',
              borderRadius: 6,
              background: 'var(--c-paper)',
              padding: 10,
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 4, flexWrap: 'wrap', gap: 6 }}>
              <span style={{ fontSize: 12, fontWeight: 500, color: 'var(--c-ink)' }}>
                副瓣对照 · 固定 10λ 圆口径，误差最多演示到 0.10λ
              </span>
            </div>
            <div className="num" style={{ display: 'flex', gap: 12, flexWrap: 'wrap', fontSize: 11, marginBottom: 4 }}>
              <span style={{ color: 'var(--c-ink3)' }}>
                ┄ 理想无遮挡 (SLL {blockageCompare.clean.sllXDb.toFixed(1)} dB)
              </span>
              <span style={{ color: 'var(--c-warn)', fontWeight: 500 }}>
                ━ {blockRatio && epsMm ? '遮挡与公差' : blockRatio ? '只计遮挡' : epsMm ? '只计公差' : '无附加误差'} (SLL {blockageCompare.impaired.sllXDb.toFixed(1)} dB)
              </span>
            </div>

            <svg viewBox={`0 0 ${w} ${h}`} style={{ width: '100%', height: 'auto', display: 'block' }}>
              {[0, -10, -20, -30, -40].map((db) => {
                const y = pT + ((0 - db) / 40) * ph;
                return (
                  <g key={db}>
                    <line x1={pL} y1={y} x2={w - pR} y2={y} stroke="var(--c-rule)" />
                    <text x={pL - 5} y={y + 3.5} textAnchor="end" fontSize="9.5" fontFamily="var(--f-mono)" fill="var(--c-ink3)">
                      {db}
                    </text>
                  </g>
                );
              })}
              {[-0.5, -0.25, 0, 0.25, 0.5].map((u) => {
                const x = pL + ((u + 0.5) / 1.0) * pw;
                return (
                  <text key={u} x={x} y={h - 8} textAnchor="middle" fontSize="9.5" fontFamily="var(--f-mono)" fill="var(--c-ink3)">
                    u={u}
                  </text>
                );
              })}
              {/* Clean aperture dashed */}
              <path
                d={Array.from(blockageCompare.clean.cutAxis)
                  .map((u, i) => ({ u, db: blockageCompare.clean.cutUDb[i] }))
                  .filter((pt) => pt.u >= -0.5 && pt.u <= 0.5)
                  .map((pt, i) => {
                    const x = pL + ((pt.u + 0.5) / 1.0) * pw;
                    const y = pT + ((0 - Math.max(-40, pt.db)) / 40) * ph;
                    return `${i === 0 ? 'M' : 'L'}${x.toFixed(1)},${y.toFixed(1)}`;
                  })
                  .join(' ')}
                fill="none"
                stroke="var(--c-ink3)"
                strokeWidth={1.3}
                strokeDasharray="4 3"
              />
              {/* Blocked + rough aperture solid */}
              <path
                d={Array.from(blockageCompare.impaired.cutAxis)
                  .map((u, i) => ({ u, db: blockageCompare.impaired.cutUDb[i] }))
                  .filter((pt) => pt.u >= -0.5 && pt.u <= 0.5)
                  .map((pt, i) => {
                    const x = pL + ((pt.u + 0.5) / 1.0) * pw;
                    const y = pT + ((0 - Math.max(-40, pt.db)) / 40) * ph;
                    return `${i === 0 ? 'M' : 'L'}${x.toFixed(1)},${y.toFixed(1)}`;
                  })
                  .join(' ')}
                fill="none"
                stroke="var(--c-warn)"
                strokeWidth={1.9}
              />
            </svg>

            <div className="num" style={{ display: 'flex', justifyContent: 'space-between', fontSize: 11, color: 'var(--c-ink2)', borderTop: '1px solid var(--c-rule)', paddingTop: 6 }}>
              <span>单计遮挡 −{blk.lossDb.toFixed(2)} dB · FFT 合计 −{Math.max(0, blockageCompare.gainDropDb).toFixed(2)} dB</span>
              <span>第一副瓣变化 {(blockageCompare.impaired.sllXDb - blockageCompare.clean.sllXDb).toFixed(1)} dB</span>
            </div>
          </div>
        </div>
      </div>

      {/* Controls */}
      <div className="ctrl ctrl-grid" style={{ borderTop: '1px solid var(--c-rule)' }}>
        <label className="sl">
          <span className="lb">
            表面均方根误差 ε{!enabledMap.ruze && '（未计入）'} <b className="num">{state.epsMm.toFixed(2)} mm</b>
          </span>
          <input
            type="range"
            min={0}
            max={10}
            step={0.05}
            value={state.epsMm}
            onChange={(e) => onChange({ epsMm: Number(e.target.value) })}
          />
        </label>

        <label className="sl">
          <span className="lb">
            工作频率 f <b className="num">{state.freqGhz.toFixed(1)} GHz</b>
          </span>
          <input
            type="range"
            min={1}
            max={100}
            step={0.1}
            value={state.freqGhz}
            onChange={(e) => onChange({ freqGhz: Number(e.target.value) })}
          />
        </label>

        <label className="sl">
          <span className="lb">
            口径 Dₐ <b className="num">{state.diameterM.toFixed(2)} m</b>
          </span>
          <input
            type="range"
            min={Math.log10(.3)}
            max={Math.log10(300)}
            step="any"
            value={Math.log10(state.diameterM)}
            aria-valuetext={state.diameterM.toFixed(2)+' m'}
            onChange={(e) => onChange({ diameterM: Math.round(20*10**Number(e.target.value))/20 })}
          />
        </label>

        <label className="sl">
          <span className="lb">
            中心遮挡比 d/Dₐ{!enabledMap.block && '（未计入）'} <b className="num">{(state.blockRatio * 100).toFixed(0)}%</b>
          </span>
          <input
            type="range"
            min={0}
            max={0.95}
            step={0.001}
            value={state.blockRatio}
            onChange={(e) => onChange({ blockRatio: Number(e.target.value) })}
          />
        </label>

        <div className="row" style={{ gap: 6, flexWrap: 'wrap' }}>
          <button
            type="button"
            className="ibtn sm"
            onClick={() => onChange({ diameterM: 3.0, epsMm: 0.5, freqGhz: 30, blockRatio: 0.12 })}
          >
            3m @ 30GHz 基准
          </button>
          <button
            type="button"
            className="ibtn sm"
            onClick={() => onChange({ diameterM: 70, epsMm: 0.6, freqGhz: 32, blockRatio: 0.11 })}
          >
            70m 深空站 Ka
          </button>
          <button
            type="button"
            className="ibtn sm"
            onClick={() => onChange({ diameterM: 300, epsMm: 5.0, freqGhz: 3.0, blockRatio: 0.04 })}
          >
            FAST 300m @ 3GHz
          </button>
        </div>
      </div>
    </div>
      </MathProse>
  );
}
