import { useEffect, useMemo, useState } from 'react';
import { Shield } from 'lucide-react';
import {
  hertzTerms,
  electricWaveImpedance,
  magneticWaveImpedance,
  cAbs,
  cArgDeg,
  ETA0,
  C0,
} from '../../kernel/radiation/index.ts';
import { GateCard } from '../PedagogyCards.tsx';
import { MathProse } from '../RichText.tsx';

type CompMode = 'Etheta' | 'Hphi' | 'Er';
type SourceMode = 'both' | 'electric' | 'magnetic';

// All electric-field amplitudes in the upper graph share the broadside
// radiation term at kr = 1 as their reference. Neither Er term radiates.
export function radialTerms(kr: number, onAxis: boolean) {
  const induction = onAxis ? 2 / kr ** 2 : 0;
  const staticField = induction / kr;
  return { induction, staticField, total: Math.hypot(induction, staticField) };
}

interface S4ThreeTermsImpedanceProps {
  externalPreset?: Record<string, unknown> | null;
  g2Passed: boolean;
  onG2Pass: () => void;
}

export function S4ThreeTermsImpedance({ externalPreset, g2Passed, onG2Pass }: S4ThreeTermsImpedanceProps) {
  const [kr, setKr] = useState(1.0);
  const [comp, setComp] = useState<CompMode>('Etheta');
  const [radialOnAxis, setRadialOnAxis] = useState(false);
  const radialZero = comp === 'Er' && !radialOnAxis;
  const [sourceMode, setSourceMode] = useState<SourceMode>('both');
  const [showStatic, setShowStatic] = useState(true);
  const [showShieldCard, setShowShieldCard] = useState(false);
  const [freqMHz, setFreqMHz] = useState(C0 / 1e6); // λ = 1 m

  useEffect(() => {
    if (!externalPreset) return;
    if (typeof externalPreset.kr === 'number') setKr(Math.max(0.01, Math.min(100, externalPreset.kr)));
    if (typeof externalPreset.showStatic === 'boolean') setShowStatic(externalPreset.showStatic);
    if (typeof externalPreset.showShieldCard === 'boolean') setShowShieldCard(externalPreset.showShieldCard);
    if (
      externalPreset.sourceMode === 'both' ||
      externalPreset.sourceMode === 'electric' ||
      externalPreset.sourceMode === 'magnetic'
    ) {
      setSourceMode(externalPreset.sourceMode);
    }
  }, [externalPreset]);

  const terms = hertzTerms(kr);
  const zwE = electricWaveImpedance(kr);
  const zwM = magneticWaveImpedance(kr);

  // Static deviation check for Gate G2 (Spec §2.3 G2: H_phi dev = sqrt(1+kr^2)-1 <= 5% => kr <= 0.320)
  const hStaticDevPct = (Math.sqrt(1 + kr * kr) - 1) * 100;
  const eStaticDevPct = Math.abs(Math.sqrt(1 - kr * kr + kr ** 4) - 1) * 100;
  const maxStaticDevPct = Math.max(hStaticDevPct, eStaticDevPct);
  const g2NowOk = maxStaticDevPct <= 5;

  useEffect(() => {
    if (g2NowOk && !g2Passed) {
      onG2Pass();
    }
  }, [g2NowOk, g2Passed, onG2Pass]);

  // Log-x chart geometry: kr in [0.01, 100] (4 decades)
  const W = 720;
  const H1 = 230;
  const H2 = 210;
  const padL = 54;
  const padR = 54;
  const padT = 18;
  const padB = 26;
  const plotW = W - padL - padR;

  const krToX = (v: number) => padL + ((Math.log10(v) - -2) / 4) * plotW;

  // Top plot curves: normalized to radiation term at kr = 1 (i.e. |term| * (1/kr) for Etheta/Hphi)
  const topPlot = useMemo(() => {
    const yMinLog = -2.5;
    const yMaxLog = 5.5;
    const toY = (val: number) => {
      const lv = Math.log10(Math.max(1e-4, val));
      const clamped = Math.max(yMinLog, Math.min(yMaxLog, lv));
      return padT + ((yMaxLog - clamped) / (yMaxLog - yMinLog)) * (H1 - padT - padB);
    };
    const N = 160;
    const pRad: string[] = [];
    const pInd: string[] = [];
    const pQs: string[] = [];
    const pTot: string[] = [];
    const pStat: string[] = [];

    for (let i = 0; i <= N; i++) {
      const logKr = -2 + (i / N) * 4;
      const v = Math.pow(10, logKr);
      const x = krToX(v);
      const t1 = 1 / v;
      const t2 = 1 / (v * v);
      const t3 = 1 / (v * v * v);

      if (comp === 'Etheta') {
        const tot = Math.sqrt(1 - 1 / (v * v) + 1 / Math.pow(v, 4)) / v;
        pRad.push(`${i === 0 ? 'M' : 'L'}${x.toFixed(1)},${toY(t1).toFixed(1)}`);
        pInd.push(`${i === 0 ? 'M' : 'L'}${x.toFixed(1)},${toY(t2).toFixed(1)}`);
        pQs.push(`${i === 0 ? 'M' : 'L'}${x.toFixed(1)},${toY(t3).toFixed(1)}`);
        pTot.push(`${i === 0 ? 'M' : 'L'}${x.toFixed(1)},${toY(tot).toFixed(1)}`);
        pStat.push(`${i === 0 ? 'M' : 'L'}${x.toFixed(1)},${toY(t3).toFixed(1)}`);
      } else if (comp === 'Hphi') {
        const tot = Math.sqrt(1 + 1 / (v * v)) / v;
        pRad.push(`${i === 0 ? 'M' : 'L'}${x.toFixed(1)},${toY(t1).toFixed(1)}`);
        pInd.push(`${i === 0 ? 'M' : 'L'}${x.toFixed(1)},${toY(t2).toFixed(1)}`);
        pTot.push(`${i === 0 ? 'M' : 'L'}${x.toFixed(1)},${toY(tot).toFixed(1)}`);
        pStat.push(`${i === 0 ? 'M' : 'L'}${x.toFixed(1)},${toY(t2).toFixed(1)}`);
      } else {
        const { induction, staticField, total } = radialTerms(v, radialOnAxis);
        if (total === 0) continue; // A genuine zero cannot be placed on a log scale.
        const start = (i === 0 ? 'M' : 'L') + x.toFixed(1) + ',';
        pInd.push(start + toY(induction).toFixed(1));
        pQs.push(start + toY(staticField).toFixed(1));
        pTot.push(start + toY(total).toFixed(1));
        pStat.push(start + toY(staticField).toFixed(1));
      }
    }
    return {
      rad: pRad.join(' '),
      ind: pInd.join(' '),
      qs: pQs.join(' '),
      tot: pTot.join(' '),
      stat: pStat.join(' '),
      toY,
    };
  }, [comp, radialOnAxis]);

  // Bottom plot: |Zw| (1 Ω to 100 kΩ = 10^0..10^5) & phase (-90..+90)
  const botPlot = useMemo(() => {
    const toYZ = (ohm: number) => {
      const lv = Math.max(0, Math.min(5, Math.log10(Math.max(1, ohm))));
      return padT + ((5 - lv) / 5) * (H2 - padT - padB);
    };
    const toYP = (deg: number) => padT + ((90 - deg) / 180) * (H2 - padT - padB);

    const N = 160;
    const zeMag: string[] = [];
    const zmMag: string[] = [];
    const zePh: string[] = [];
    const zmPh: string[] = [];

    for (let i = 0; i <= N; i++) {
      const v = Math.pow(10, -2 + (i / N) * 4);
      const x = krToX(v);
      const e = electricWaveImpedance(v);
      const m = magneticWaveImpedance(v);
      zeMag.push(`${i === 0 ? 'M' : 'L'}${x.toFixed(1)},${toYZ(e.magOhm).toFixed(1)}`);
      zmMag.push(`${i === 0 ? 'M' : 'L'}${x.toFixed(1)},${toYZ(m.magOhm).toFixed(1)}`);
      zePh.push(`${i === 0 ? 'M' : 'L'}${x.toFixed(1)},${toYP(e.phaseDeg).toFixed(1)}`);
      zmPh.push(`${i === 0 ? 'M' : 'L'}${x.toFixed(1)},${toYP(m.phaseDeg).toFixed(1)}`);
    }

    return {
      zeMag: zeMag.join(' '),
      zmMag: zmMag.join(' '),
      zePh: zePh.join(' '),
      zmPh: zmPh.join(' '),
      toYZ,
      toYP,
      etaY: toYZ(ETA0),
    };
  }, []);

  const curX = krToX(kr);
  const lambdaM = C0 / (freqMHz * 1e6);
  const physDistM = (kr / (2 * Math.PI)) * lambdaM;
  const krSlider = (Math.log10(kr) - -2) / 4;

  return (
    <MathProse>
    <div style={{ display: 'grid', gap: 16 }}>
      <div className="sbx" id="sbx-S4">
        <div className="sbx-h">
          <span className="sb-id">S4</span>
          <span className="sb-t">各场分量随距离的变化与波阻抗</span>
          <span style={{ flex: 1 }} />
          <div className="seg">
            <button type="button" aria-pressed={comp === 'Etheta'} onClick={() => setComp('Etheta')}>|E_θ| 三项</button>
            <button type="button" aria-pressed={comp === 'Hphi'} onClick={() => setComp('Hphi')}>|H_φ| 两项</button>
            <button type="button" aria-pressed={comp === 'Er'} onClick={() => {setComp('Er'); setRadialOnAxis(false);}}>|E_r| 两项</button>
          </div>
          <div className="seg">
            <button type="button" aria-pressed={sourceMode === 'both'} onClick={() => setSourceMode('both')}>电+磁</button>
            <button type="button" aria-pressed={sourceMode === 'electric'} onClick={() => setSourceMode('electric')}>仅电振子</button>
            <button type="button" aria-pressed={sourceMode === 'magnetic'} onClick={() => setSourceMode('magnetic')}>仅小环</button>
          </div>
        </div>

        <div style={{ padding: '10px 14px', background: 'var(--c-paper)', display: 'grid', gap: 6 }}>
          <div className="r2-presets" data-no-math="true">
            <button type="button" className="ibtn sm" onClick={() => {
              setComp('Etheta'); setSourceMode('both'); setShowStatic(true); setShowShieldCard(false); setKr(1); setFreqMHz(C0 / 1e6);
            }}>复位到等长处</button>
            <button type="button" className="ibtn sm" onClick={() => {setKr(6 * Math.PI); setFreqMHz(C0 / 1e6); setComp('Etheta');}}>三米正侧面</button>
            <span>kr = {kr.toFixed(3)}　{comp === 'Etheta' && <>横向电场幅度 ÷ 辐射项幅度 = {terms.sumOverFar.toPrecision(4)}</>}</span>
          </div>
          {comp === 'Er' && <div data-no-math="true">
            <div className="r2-presets" role="group" aria-label="上图电振子径向场的观察方向">
              <button type="button" className="ibtn sm" aria-pressed={!radialOnAxis} onClick={() => setRadialOnAxis(false)}>正侧面 90°</button>
              <button type="button" className="ibtn sm" aria-pressed={radialOnAxis} onClick={() => setRadialOnAxis(true)}>轴上 0°</button>
              <span role="status">{radialZero ? 'cos θ = 0，径向电场的两项都为零。' :
                'cos θ = 1，径向电场只剩 1/r² 和 1/r³ 两项，合成幅度为 ' + radialTerms(kr, true).total.toPrecision(4) + ' 倍。'}</span>
            </div>
            <small>上图以 kr = 1 时正侧面的横向辐射项为 1。切换方向只改变上图，下图仍比较正侧面的横向波阻抗。</small>
          </div>}
          {/* Top plot: 3 terms */}
          <svg viewBox={`0 0 ${W} ${H1}`} style={{ width: '100%', height: 225, display: 'block' }}>
            {/* kr < 1 reactive near-field tint */}
            <rect x={padL} y={padT} width={krToX(1) - padL} height={H1 - padT - padB} fill="var(--c-reactive)" opacity={0.07} />
            <text x={padL + 6} y={padT + 14} fontSize={10.5} fill="var(--c-reactive)" fontFamily="var(--f-mono)">
              kr &lt; 1 感应近场
            </text>

            {/* Grid ticks */}
            {[0.01, 0.1, 1, 10, 100].map((v) => {
              const x = krToX(v);
              return (
                <g key={v}>
                  <line x1={x} y1={padT} x2={x} y2={H1 - padB} stroke="var(--c-rule)" strokeDasharray={v === 1 ? '4 3' : undefined} />
                  <text x={x} y={H1 - 8} textAnchor="middle" fontSize={10} fill="var(--c-ink3)" fontFamily="var(--f-mono)">
                    kr={v} ({(v / (2 * Math.PI)).toFixed(v < 1 ? 3 : 1)}λ)
                  </text>
                </g>
              );
            })}
            {[-2, 0, 2, 4].map((p) => {
              const y = topPlot.toY(Math.pow(10, p));
              return (
                <g key={p}>
                  <line x1={padL} y1={y} x2={W - padR} y2={y} stroke="var(--c-rule)" opacity={0.6} />
                  <text x={padL - 6} y={y + 3} textAnchor="end" fontSize={10} fill="var(--c-ink3)" fontFamily="var(--f-mono)">
                    10^{p}
                  </text>
                </g>
              );
            })}

            {/* Three terms — Iron Rule #3: rad=--c-beam solid, ind=--c-reactive long-dash, qs=--c-reactive dotted */}
            {topPlot.rad && <path d={topPlot.rad} fill="none" stroke="var(--c-beam)" strokeWidth={1.8} />}
            {topPlot.ind && <path d={topPlot.ind} fill="none" stroke="var(--c-reactive)" strokeWidth={1.6} strokeDasharray="8 4" />}
            {topPlot.qs && <path d={topPlot.qs} fill="none" stroke="var(--c-reactive)" strokeWidth={1.6} strokeDasharray="2 3" />}

            {/* Static approximation overlay (A2) */}
            {showStatic && topPlot.stat && <path d={topPlot.stat} fill="none" stroke="var(--c-warn)" strokeWidth={1.4} strokeDasharray="5 3" opacity={0.75} />}

            {/* Exact total field */}
            {topPlot.tot && <path d={topPlot.tot} fill="none" stroke="var(--c-efield)" strokeWidth={2.4} />}

            {/* Slope labels */}
            {comp === 'Etheta' && (
              <>
                <text x={krToX(22)} y={topPlot.toY(1 / 22) - 6} fontSize={10.5} fill="var(--c-beam)" fontFamily="var(--f-mono)">1/r (斜率 −1)</text>
                <text x={krToX(0.28)} y={topPlot.toY(1 / (0.28 * 0.28)) + 13} fontSize={10.5} fill="var(--c-reactive)" fontFamily="var(--f-mono)">1/r² (−2)</text>
                <text x={krToX(0.06)} y={topPlot.toY(1 / Math.pow(0.06, 3)) + 14} fontSize={10.5} fill="var(--c-reactive)" fontFamily="var(--f-mono)">1/r³ (−3)</text>
              </>
            )}

            {/* sqrt(2) dip marker */}
            {comp === 'Etheta' && (
              <g>
                <circle cx={krToX(Math.SQRT2)} cy={topPlot.toY(Math.sqrt(3) / (2 * Math.SQRT2))} r={3.5} fill="var(--c-current)" />
                <text x={krToX(Math.SQRT2) + 6} y={topPlot.toY(Math.sqrt(3) / (2 * Math.SQRT2)) + 12} fontSize={9.5} fill="var(--c-current)" fontFamily="var(--f-mono)">
                  kr=√2 比值最小
                </text>
              </g>
            )}

            {/* Cursor line */}
            <line x1={curX} y1={padT} x2={curX} y2={H1 - padB} stroke="var(--c-ink)" strokeWidth={1.4} />
            {radialZero && <g>
              <rect x="110" y="65" width="500" height="88" rx="7" fill="var(--c-paper)" stroke="var(--c-rule)" />
              <text x={W/2} y="101" textAnchor="middle" fontSize="22" fill="var(--c-ink)">正侧面　|Eᵣ| = 0</text>
              <text x={W/2} y="133" textAnchor="middle" fontSize="17" fill="var(--c-ink2)">对数轴上无法画出零值。切到轴上，再看两项怎样衰减。</text>
            </g>}
          </svg>

          {/* Bottom plot: Wave Impedance |Zw| and phase */}
          <svg viewBox={`0 0 ${W} ${H2}`} style={{ width: '100%', height: 205, display: 'block', borderTop: '1px solid var(--c-rule)' }}>
            <rect x={padL} y={padT} width={krToX(1) - padL} height={H2 - padT - padB} fill="var(--c-reactive)" opacity={0.07} />
            {[0.01, 0.1, 1, 10, 100].map((v) => (
              <line key={v} x1={krToX(v)} y1={padT} x2={krToX(v)} y2={H2 - padB} stroke="var(--c-rule)" strokeDasharray={v === 1 ? '4 3' : undefined} />
            ))}
            {[1, 10, 100, 1000, 10000, 100000].map((ohm) => {
              const y = botPlot.toYZ(ohm);
              const lb = ohm >= 1000 ? `${ohm / 1000}kΩ` : `${ohm}Ω`;
              return (
                <g key={ohm}>
                  <line x1={padL} y1={y} x2={W - padR} y2={y} stroke="var(--c-rule)" opacity={0.55} />
                  <text x={padL - 6} y={y + 3} textAnchor="end" fontSize={9.5} fill="var(--c-ink3)" fontFamily="var(--f-mono)">{lb}</text>
                </g>
              );
            })}

            {/* Right axis phase ticks */}
            {[-90, 0, 90].map((deg) => (
              <text key={deg} x={W - padR + 6} y={botPlot.toYP(deg) + 3} fontSize={9.5} fill="var(--c-phase)" fontFamily="var(--f-mono)">
                {deg > 0 ? `+${deg}°` : `${deg}°`}
              </text>
            ))}

            {/* eta0 reference line */}
            <line x1={padL} y1={botPlot.etaY} x2={W - padR} y2={botPlot.etaY} stroke="var(--c-beam)" strokeDasharray="5 3" strokeWidth={1.2} />
            <text x={W - padR - 86} y={botPlot.etaY - 5} fontSize={10} fill="var(--c-beam)" fontFamily="var(--f-mono)">η₀ = 376.73 Ω</text>

            {/* Electric dipole |Zw| & phase */}
            {sourceMode !== 'magnetic' && (
              <>
                <path d={botPlot.zeMag} fill="none" stroke="var(--c-efield)" strokeWidth={2.2} />
                <path d={botPlot.zePh} fill="none" stroke="var(--c-efield)" strokeWidth={1.1} strokeDasharray="3 3" opacity={0.65} />
                <text x={krToX(0.025)} y={botPlot.toYZ(electricWaveImpedance(0.025).magOhm) + 14} fontSize={10} fill="var(--c-efield)" fontFamily="var(--f-mono)">
                  电振子 (高阻容性)
                </text>
              </>
            )}

            {/* Magnetic loop |Zw| & phase */}
            {sourceMode !== 'electric' && (
              <>
                <path d={botPlot.zmMag} fill="none" stroke="var(--c-hfield)" strokeWidth={2.2} />
                <path d={botPlot.zmPh} fill="none" stroke="var(--c-hfield)" strokeWidth={1.1} strokeDasharray="3 3" opacity={0.65} />
                <text x={krToX(0.025)} y={botPlot.toYZ(magneticWaveImpedance(0.025).magOhm) - 8} fontSize={10} fill="var(--c-hfield)" fontFamily="var(--f-mono)">
                  小环 (低阻感性)
                </text>
              </>
            )}

            {/* Cursor line & dots */}
            <line x1={curX} y1={padT} x2={curX} y2={H2 - padB} stroke="var(--c-ink)" strokeWidth={1.4} />
            {sourceMode !== 'magnetic' && <circle cx={curX} cy={botPlot.toYZ(zwE.magOhm)} r={4} fill="var(--c-efield)" />}
            {sourceMode !== 'electric' && <circle cx={curX} cy={botPlot.toYZ(zwM.magOhm)} r={4} fill="var(--c-hfield)" />}
            <text x={padL} y={H2 - 6} fontSize={10} fill="var(--c-ink3)" fontFamily="var(--f-mono)">
              实线：波阻抗模 |Z_w|（左轴） · 虚线：相角 ∠Z_w（右轴）
            </text>
          </svg>
        </div>

        {/* Controls & live readout strip */}
        <div className="sbx-c" style={{ display: 'grid', gap: 12 }}>
          <div style={{ display: 'grid', gridTemplateColumns: '2fr 1fr', gap: 12, alignItems: 'center' }}>
            <label className="sl" data-tok="phase">
              <span className="lb">
                <span>电距离游标 kr（r / λ = {(kr / (2 * Math.PI)).toFixed(3)}）</span>
                <b className="num">kr = {kr.toFixed(3)} rad</b>
              </span>
              <input
                type="range"
                min={0}
                max={1}
                step={0.002}
                value={krSlider}
                onChange={(e) => setKr(Number(Math.pow(10, -2 + parseFloat(e.target.value) * 4).toFixed(4)))}
              />
            </label>
            <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
              <span style={{ fontSize: 12, color: 'var(--c-ink3)' }}>换算频率</span>
              <input
                type="number"
                aria-label="换算频率，兆赫" value={freqMHz}
                min={0.01}
                step="any"
                onChange={(e) => setFreqMHz(Math.max(0.01, parseFloat(e.target.value) || C0 / 1e6))}
                style={{ width: 104, height: 28, border: '1px solid var(--c-rule2)', borderRadius: 5, padding: '0 6px', background: 'var(--c-panel)', fontFamily: 'var(--f-mono)', fontSize: 12 }}
              />
              <span className="num" style={{ fontSize: 12 }}>MHz ⇒ r = {physDistM < 1 ? `${(physDistM * 100).toFixed(1)} cm` : `${physDistM.toFixed(2)} m`}</span>
            </div>
          </div>

          <div className="row" style={{ gap: 6, justifyContent: 'space-between' }}>
            <div className="row" style={{ gap: 6 }}>
              {[
                { lb: 'kr=0.1 (近场)', v: 0.1 },
                { lb: 'kr=0.30', v: 0.3 },
                { lb: 'kr=1 (电场三项等幅)', v: 1.0 },
                { lb: 'kr=√2 (0.866谷)', v: Math.SQRT2 },
                { lb: 'kr=2π (r=λ)', v: 2 * Math.PI },
              ].map((p) => (
                <button key={p.lb} type="button" className="ibtn sm" onClick={() => setKr(p.v)}>{p.lb}</button>
              ))}
            </div>
            <div className="row" style={{ gap: 10 }}>
              <label className="chk" style={{ fontSize: 12 }}>
                <input type="checkbox" checked={showStatic} onChange={(e) => setShowStatic(e.target.checked)} />
                显示静态场对照 (A2)
              </label>
              <button type="button" className={`ibtn sm${showShieldCard ? ' pri' : ' ghost'}`} onClick={() => setShowShieldCard((v) => !v)}>
                <Shield size={13} /> 屏蔽直觉小卡
              </button>
            </div>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', gap: 8 }}>
            <div style={{ padding: '7px 10px', borderRadius: 6, background: 'var(--c-sunk)' }}>
              <div style={{ fontSize: 11, color: 'var(--c-ink3)' }}>电振子横向电场 · 合成/辐射项</div>
              <div className="num" style={{ fontSize: 13, fontWeight: 700, color: 'var(--c-ink)' }}>
                {terms.dominant === 'radiation' ? '辐射项 1/r' : terms.dominant === 'boundary' ? '边界 kr≈1' : '准静态 1/r³'} · {terms.sumOverFar.toFixed(3)}×
              </div>
            </div>
            <div style={{ padding: '7px 10px', borderRadius: 6, background: 'var(--c-sunk)' }}>
              <div style={{ fontSize: 11, color: 'var(--c-ink3)' }}>电振子波阻抗 Z_w^(e)</div>
              <div className="num" style={{ fontSize: 13, fontWeight: 700, color: 'var(--c-efield)' }}>
                {zwE.magOhm.toFixed(1)} Ω ∠ {zwE.phaseDeg.toFixed(1)}°
              </div>
            </div>
            <div style={{ padding: '7px 10px', borderRadius: 6, background: 'var(--c-sunk)' }}>
              <div style={{ fontSize: 11, color: 'var(--c-ink3)' }}>小环波阻抗 Z_w^(m)</div>
              <div className="num" style={{ fontSize: 13, fontWeight: 700, color: 'var(--c-hfield)' }}>
                {zwM.magOhm.toFixed(1)} Ω ∠ {zwM.phaseDeg.toFixed(1)}°
              </div>
            </div>
            <div style={{ padding: '7px 10px', borderRadius: 6, background: 'var(--c-sunk)' }}>
              <div style={{ fontSize: 11, color: 'var(--c-ink3)' }}>相对静态极限偏差</div>
              <div className="num" style={{ fontSize: 13, fontWeight: 700, color: maxStaticDevPct <= 5 ? 'var(--c-ok)' : 'var(--c-ink2)' }}>
                {maxStaticDevPct > 200 ? '>200%' : `${maxStaticDevPct.toFixed(2)}%`}
              </div>
            </div>
          </div>

          {showShieldCard && (
            <div style={{ padding: '10px 12px', borderRadius: 6, border: '1px solid var(--c-rule2)', background: 'var(--c-sunk)', fontSize: 12.5, lineHeight: '20px' }}>
              <span className="tag-badge" style={{ marginRight: 6 }}>示意 · EMC 屏蔽直觉</span>
              在相同的近场测距下，先看哪种场占优势。电场耦合较强时，可先试导电屏蔽。若干扰主要来自低频线圈，优先减小回路面积、增加间距，也可试用高磁导率材料引导磁通。屏蔽效果还取决于频率、厚度和缝隙。固定接收位置，比较加屏蔽前后的感应电压，才能检验方案。
            </div>
          )}
        </div>
      </div>

      <GateCard
        id="G2"
        title="找回静电偶极子"
        task="向左拖动上方 S4 的 kr 游标，直到电振子的全场与“静电偶极子 + 毕奥–萨伐尔”静态预测在幅度上的最大偏差不超过 5%。"
        passed={g2Passed}
        statusChips={[
          { label: `当前 kr = ${kr.toFixed(3)}`, ok: g2NowOk },
          { label: `静态偏差 ${maxStaticDevPct > 200 ? '>200%' : `${maxStaticDevPct.toFixed(2)}%`}`, ok: g2NowOk, warn: !g2NowOk },
          { label: '目标 ≤ 5%', ok: g2Passed },
        ]}
        hintText="先让 H_φ 的幅度偏差 √(1+(kr)²)−1 不超过 5%，再看电场是否也满足要求。"
        passMessage="在 kr 约为 0.32 及以下时，这两种静态近似的幅度偏差均不超过 5%。若仪器还测相位，需要另行核对。"
      />
    </div>
      </MathProse>
  );
}
