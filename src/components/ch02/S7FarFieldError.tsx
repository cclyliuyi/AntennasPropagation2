import { useEffect, useMemo, useState } from 'react';
import {
  farFieldErrorAt,
  solveFarFieldMinR,
} from '../../kernel/radiation/index.ts';
import { MathProse } from '../RichText.tsx';

interface S7FarFieldErrorProps {
  externalPreset?: Record<string, unknown> | null;
}

export function transversePhasorErrorPct(rLambda: number) {
  const x = 1 / (2 * Math.PI * rLambda);
  return 100 * Math.hypot(x, x * x);
}

export function S7FarFieldError({ externalPreset }: S7FarFieldErrorProps) {
  const [thetaDeg, setThetaDeg] = useState(90);
  const [tolAmpPct, setTolAmpPct] = useState(1.0);
  const [tolPhaseDeg, setTolPhaseDeg] = useState(5.0);
  const [rCursor, setRCursor] = useState(3);
  const [finiteLenOn, setFiniteLenOn] = useState(false);
  const [finiteLenLambda, setFiniteLenLambda] = useState(0.2);
  const [triangularOn, setTriangularOn] = useState(false);

  useEffect(() => {
    if (!externalPreset) return;
    if (typeof externalPreset.tolAmpPct === 'number') setTolAmpPct(externalPreset.tolAmpPct);
    if (typeof externalPreset.tolPhaseDeg === 'number') setTolPhaseDeg(externalPreset.tolPhaseDeg);
    if (typeof externalPreset.finiteLenOn === 'boolean') setFiniteLenOn(externalPreset.finiteLenOn);
    if (typeof externalPreset.finiteLenLambda === 'number') setFiniteLenLambda(externalPreset.finiteLenLambda);
    if (typeof externalPreset.triangularOn === 'boolean') setTriangularOn(externalPreset.triangularOn);
  }, [externalPreset]);

  const finiteOpt = finiteLenOn
    ? { finiteLengthLambda: finiteLenLambda, profile: triangularOn ? ('triangular' as const) : ('uniform' as const) }
    : undefined;

  const solved = useMemo(
    () => solveFarFieldMinR(tolAmpPct, tolPhaseDeg),
    [tolAmpPct, tolPhaseDeg],
  );

  const curErr = useMemo(
    () => farFieldErrorAt(rCursor, (thetaDeg * Math.PI) / 180, finiteOpt),
    [rCursor, thetaDeg, finiteOpt],
  );

  // Log-x plot: r/lambda in [0.1, 20]
  const W = 680;
  const H = 260;
  const padL = 52;
  const padR = 24;
  const padT = 18;
  const padB = 28;
  const plotW = W - padL - padR;
  const plotH = H - padT - padB;

  const logMinX = Math.log10(0.1);
  const logMaxX = Math.log10(20);
  const rToX = (r: number) => padL + ((Math.log10(Math.max(0.1, Math.min(20, r))) - logMinX) / (logMaxX - logMinX)) * plotW;

  // Log-y axis: 0.01 to 100 (% for amp & Er/Etheta*100, deg for phase)
  const logMinY = -2;
  const logMaxY = 2;
  const valToY = (v: number) => {
    const lv = Math.max(logMinY, Math.min(logMaxY, Math.log10(Math.max(1e-3, v))));
    return padT + ((logMaxY - lv) / (logMaxY - logMinY)) * plotH;
  };

  const curves = useMemo(() => {
    const N = 110;
    const ampPts: string[] = [];
    const phPts: string[] = [];
    const erPts: string[] = [];
    const finPts: string[] = [];

    for (let i = 0; i <= N; i++) {
      const r = Math.pow(10, logMinX + (i / N) * (logMaxX - logMinX));
      const x = rToX(r);
      const e = farFieldErrorAt(r, (thetaDeg * Math.PI) / 180, finiteOpt);
      ampPts.push(`${i === 0 ? 'M' : 'L'}${x.toFixed(1)},${valToY(e.ampErrPct).toFixed(1)}`);
      phPts.push(`${i === 0 ? 'M' : 'L'}${x.toFixed(1)},${valToY(e.phaseErrDeg).toFixed(1)}`);
      erPts.push(`${i === 0 ? 'M' : 'L'}${x.toFixed(1)},${valToY(e.erOverEtheta * 100).toFixed(1)}`);
      if (e.finiteAmpErrPct !== undefined) {
        finPts.push(`${i === 0 ? 'M' : 'L'}${x.toFixed(1)},${valToY(e.finiteAmpErrPct).toFixed(1)}`);
      }
    }
    return {
      amp: ampPts.join(' '),
      ph: phPts.join(' '),
      er: erPts.join(' '),
      fin: finPts.join(' '),
    };
  }, [thetaDeg, finiteOpt, logMinX, logMaxX]);

  const phasorPct = transversePhasorErrorPct(rCursor);
  const rSlider = (Math.log10(rCursor) - logMinX) / (logMaxX - logMinX);

  return (
    <MathProse>
    <div className="sbx" id="sbx-S7">
      <div className="sbx-h">
        <span className="sb-id">S7</span>
        <span className="sb-t">用横向电场的幅度和相位核对远场近似</span>
        <span style={{ flex: 1 }} />
        <span className="tag-badge num">三项容差要求 r ≥ {solved.rMinAllLambda.toFixed(3)} λ</span>
      </div>

      <div className="r2-presets" data-no-math="true">
        <button type="button" className="ibtn sm" onClick={() => {
          setRCursor(3); setThetaDeg(90); setTolAmpPct(1); setTolPhaseDeg(5);
          setFiniteLenOn(false); setFiniteLenLambda(.2); setTriangularOn(false);
        }}>复位到 3λ</button>
        <button type="button" className="ibtn sm" onClick={() => setTolPhaseDeg(2)}>相位限差 2°</button>
        <button type="button" className="ibtn sm" onClick={() => setRCursor(4)}>移到 4λ</button>
        <button type="button" className="ibtn sm" onClick={() => setRCursor(5)}>移到 5λ</button>
        <span>r = {rCursor.toFixed(2)}λ　幅度误差 {curErr.ampErrPct.toFixed(3)}%　相位误差 {curErr.phaseErrDeg.toFixed(2)}°
          {curErr.ampErrPct <= tolAmpPct && curErr.phaseErrDeg <= tolPhaseDeg && curErr.qOverPPct <= 1
            ? '　满足三项要求' : '　仍有超限项'}</span>
          <span>若单独要求复场误差 ≤ 5%　当前 {phasorPct.toFixed(2)}%　{phasorPct <= 5 ? '可取辐射项' : '需保留其余项'}</span>
      </div>
      <div className="ch02-s3-grid">
        {/* Left: Log-log error plot */}
        <div style={{ padding: '10px 12px', background: 'var(--c-paper)' }}>
          <svg viewBox={`0 0 ${W} ${H}`} style={{ width: '100%', height: 255, display: 'block' }}>
            {/* Grid x */}
            {[0.1, 0.2, 0.5, 1, 2, 5, 10, 20].map((r) => {
              const x = rToX(r);
              return (
                <g key={r}>
                  <line x1={x} y1={padT} x2={x} y2={H - padB} stroke="var(--c-rule)" />
                  <text x={x} y={H - 8} textAnchor="middle" fontSize={10} fill="var(--c-ink3)" fontFamily="var(--f-mono)">
                    {r}λ
                  </text>
                </g>
              );
            })}
            {/* Grid y */}
            {[0.01, 0.1, 1, 10, 100].map((v) => {
              const y = valToY(v);
              return (
                <g key={v}>
                  <line x1={padL} y1={y} x2={W - padR} y2={y} stroke="var(--c-rule)" opacity={0.6} />
                  <text x={padL - 6} y={y + 3} textAnchor="end" fontSize={10} fill="var(--c-ink3)" fontFamily="var(--f-mono)">
                    {v}
                  </text>
                </g>
              );
            })}

            {/* Tolerance markers */}
            <line x1={rToX(solved.rMinAmpLambda)} y1={padT} x2={rToX(solved.rMinAmpLambda)} y2={H - padB} stroke="var(--c-beam)" strokeDasharray="4 3" strokeWidth={1.3} />
            <line x1={rToX(solved.rMinPhaseLambda)} y1={padT} x2={rToX(solved.rMinPhaseLambda)} y2={H - padB} stroke="var(--c-phase)" strokeDasharray="4 3" strokeWidth={1.3} />
            <text x={rToX(solved.rMinAmpLambda) + 3} y={padT + 12} fontSize={9.5} fill="var(--c-beam)" fontFamily="var(--f-mono)">
              幅度{tolAmpPct}%→{solved.rMinAmpLambda.toFixed(2)}λ
            </text>
            <text x={rToX(solved.rMinPhaseLambda) + 3} y={padT + 24} fontSize={9.5} fill="var(--c-phase)" fontFamily="var(--f-mono)">
              相位{tolPhaseDeg}°→{solved.rMinPhaseLambda.toFixed(2)}λ
            </text>

            {/* 3 main curves */}
            <path d={curves.amp} fill="none" stroke="var(--c-beam)" strokeWidth={2.2} />
            <path d={curves.ph} fill="none" stroke="var(--c-phase)" strokeWidth={2.0} />
            <path d={curves.er} fill="none" stroke="var(--c-reactive)" strokeWidth={1.8} strokeDasharray="6 3" />

            {/* Optional 21-segment finite-length curve (A1 / A7) */}
            {curves.fin && <path d={curves.fin} fill="none" stroke="var(--c-current)" strokeWidth={2.2} strokeDasharray="3 2" />}

            {/* Cursor */}
            <line x1={rToX(rCursor)} y1={padT} x2={rToX(rCursor)} y2={H - padB} stroke="var(--c-ink)" strokeWidth={1.4} />
          </svg>

          <div className="row" style={{ gap: 12, fontSize: 11.5, marginTop: 4, fontFamily: 'var(--f-mono)' }}>
            <span style={{ color: 'var(--c-beam)' }}>━ 幅度误差 (%)</span>
            <span style={{ color: 'var(--c-phase)' }}>━ 相位误差 (°)</span>
            <span style={{ color: 'var(--c-reactive)' }}>┅ |E_r/E_θ|×100% (θ={thetaDeg}°)</span>
            {finiteLenOn && (
              <span style={{ color: 'var(--c-current)' }}>
                ┄ 21段有限长 ({triangularOn ? 'A7 三角电流' : 'A1 均匀电流'} ℓ={finiteLenLambda}λ)
              </span>
            )}
          </div>
        </div>

        {/* Right: Tolerance solver & A1/A7 switches */}
        <div style={{ borderLeft: '1px solid var(--c-rule)', padding: 12, display: 'flex', flexDirection: 'column', gap: 10, background: 'var(--c-panel)', fontSize: 12.5 }}>
          <div style={{ fontWeight: 600 }}>由容差估算电流元测距下限</div>
          <span>取幅度误差曲线的远支，从 0.25λ 起查。另将无功与有功之比限制在 1% 以内。</span>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
            <label style={{ display: 'grid', gap: 3 }}>
              <span style={{ fontSize: 11.5, color: 'var(--c-ink2)' }}>幅度容差 (%)</span>
              <input
                type="number"
                step="any"
                min={0.01}
                max={20}
                value={tolAmpPct}
                onChange={(e) => setTolAmpPct(Math.min(20, Math.max(0.01, parseFloat(e.target.value) || 1)))}
                style={{ height: 30, border: '1px solid var(--c-rule2)', borderRadius: 5, padding: '0 8px', background: 'var(--c-paper)', fontFamily: 'var(--f-mono)' }}
              />
            </label>
            <label style={{ display: 'grid', gap: 3 }}>
              <span style={{ fontSize: 11.5, color: 'var(--c-ink2)' }}>相位容差 (°)</span>
              <input
                type="number"
                step="any"
                min={0.1}
                max={45}
                value={tolPhaseDeg}
                onChange={(e) => setTolPhaseDeg(Math.min(45, Math.max(0.1, parseFloat(e.target.value) || 5)))}
                style={{ height: 30, border: '1px solid var(--c-rule2)', borderRadius: 5, padding: '0 8px', background: 'var(--c-paper)', fontFamily: 'var(--f-mono)' }}
              />
            </label>
          </div>

          <div style={{ padding: '8px 10px', borderRadius: 6, background: 'var(--c-sunk)', display: 'grid', gap: 4 }} className="num">
            <div>幅度 ≤ {tolAmpPct}% 需 r ≥ <strong style={{ color: 'var(--c-beam)' }}>{solved.rMinAmpLambda.toFixed(3)}λ</strong></div>
            <div>相位 ≤ {tolPhaseDeg}° 需 r ≥ <strong style={{ color: 'var(--c-phase)' }}>{solved.rMinPhaseLambda.toFixed(3)}λ</strong></div>
            <div>|Q|/P = {curErr.qOverPPct.toPrecision(3)}%　限值 1% 需 r ≥ {solved.rMinQLambda.toFixed(3)}λ</div>
            <div style={{ borderTop: '1px solid var(--c-rule)', paddingTop: 4 }}>
              三项均满足　r ≥ <strong>{solved.rMinAllLambda.toFixed(3)}λ</strong>
            </div>
          </div>

          <label className="sl" data-tok="geom">
            <span className="lb">
              <span>当前查表距离 r / λ</span>
              <b className="num">{rCursor.toFixed(2)} λ</b>
            </span>
            <input
              type="range"
              min={0}
              max={1}
              step={0.005}
              value={rSlider}
              onChange={(e) => setRCursor(Number(Math.pow(10, logMinX + parseFloat(e.target.value) * (logMaxX - logMinX)).toFixed(3)))}
            />
          </label>

          <div className="num" style={{ fontSize: 12, color: 'var(--c-ink2)', display: 'grid', gap: 2 }}>
            <div>r = {rCursor.toFixed(2)}λ 处：幅度误差 {curErr.ampErrPct.toFixed(3)}% · 相位误差 {curErr.phaseErrDeg.toFixed(2)}°</div>
            <div>残余 |E_r / E_θ| (θ={thetaDeg}°) = {curErr.erOverEtheta.toFixed(4)}</div>
            {curErr.finiteAmpErrPct !== undefined && (
              <div style={{ color: 'var(--c-current)' }}>
                21 段叠加 vs 点源误差：{curErr.finiteAmpErrPct.toFixed(2)}%
              </div>
            )}
          </div>

          <div style={{ borderTop: '1px solid var(--c-rule)', paddingTop: 8, display: 'grid', gap: 6 }}>
            <label className="chk">
              <input type="checkbox" checked={finiteLenOn} onChange={(e) => setFiniteLenOn(e.target.checked)} />
              <strong>A1 有限长度检验</strong>（21 段电流元数值叠加）
            </label>
            {finiteLenOn && (
              <>
                <label className="sl" data-tok="current">
                  <span className="lb">
                    <span>有限振子长度 ℓ / λ</span>
                    <b className="num">{finiteLenLambda.toFixed(2)} λ</b>
                  </span>
                  <input type="range" min={0.02} max={0.5} step={0.02} value={finiteLenLambda} onChange={(e) => setFiniteLenLambda(parseFloat(e.target.value))} />
                </label>
                <label className="chk">
                  <input type="checkbox" checked={triangularOn} onChange={(e) => setTriangularOn(e.target.checked)} />
                  <strong>A7 三角电流分布</strong>（两端电流归零）
                </label>
              </>
            )}
            <div className="row" style={{ justifyContent: 'space-between' }}>
              <span style={{ fontSize: 11.5, color: 'var(--c-ink3)' }}>观测极角 θ</span>
              <div className="seg">
                {[30, 45, 60, 85, 90].map((t) => (
                  <button key={t} type="button" aria-pressed={thetaDeg === t} onClick={() => setThetaDeg(t)}>{t}°</button>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
      </MathProse>
  );
}
