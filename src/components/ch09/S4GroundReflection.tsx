import { useEffect, useMemo, useState } from 'react';
import {
  GROUND_PRESETS,
  evaluateGroundReflection,
  type GroundPresetId,
} from '../../kernel/propGround/groundrefl.ts';
import { MathProse } from '../RichText.tsx';

export interface S4ExternalPreset {
  groundId?: GroundPresetId;
  freqMhz?: number;
  psiDeg?: number;
  sigmaHM?: number;
  nonce?: number;
}

interface S4GroundReflectionProps {
  externalPreset?: S4ExternalPreset | null;
}

const PRESET_LIST: Array<{ id: GroundPresetId; label: string }> = [
  { id: 'sea', label: '海水 (80, 5)' },
  { id: 'wet', label: '湿地 (30, 0.01)' },
  { id: 'average', label: '中等地面 (15, 0.005)' },
  { id: 'dry', label: '干地 (4, 0.001)' },
];

export function S4GroundReflection({ externalPreset }: S4GroundReflectionProps) {
  const [groundId, setGroundId] = useState<GroundPresetId>('average');
  const [epsR, setEpsR] = useState<number>(GROUND_PRESETS.average.epsR);
  const [sigma, setSigma] = useState<number>(GROUND_PRESETS.average.sigma);
  const [logFreqMhz, setLogFreqMhz] = useState<number>(Math.log10(900)); // 900 MHz
  const [psiDeg, setPsiDeg] = useState<number>(14.5);
  const [sigmaHM, setSigmaHM] = useState<number>(0);
  const [logPsiAxis, setLogPsiAxis] = useState<boolean>(false);

  useEffect(() => {
    if (!externalPreset) return;
    if (externalPreset.groundId && externalPreset.groundId !== 'ideal_grazing') {
      const p = GROUND_PRESETS[externalPreset.groundId];
      setGroundId(p.id);
      setEpsR(p.epsR);
      setSigma(p.sigma);
    }
    if (typeof externalPreset.freqMhz === 'number') setLogFreqMhz(Math.log10(Math.max(0.5, externalPreset.freqMhz)));
    if (typeof externalPreset.psiDeg === 'number') setPsiDeg(externalPreset.psiDeg);
    if (typeof externalPreset.sigmaHM === 'number') setSigmaHM(externalPreset.sigmaHM);
  }, [externalPreset]);

  const freqMhz = Math.pow(10, logFreqMhz);
  const freqHz = freqMhz * 1e6;

  const active = useMemo(
    () => evaluateGroundReflection(freqHz, psiDeg, epsR, sigma, sigmaHM, false),
    [freqHz, psiDeg, epsR, sigma, sigmaHM],
  );

  // Sample curves over psi in [0.1, 90] deg
  const samples = useMemo(() => {
    const n = 220;
    const psiArr: number[] = [];
    const magH: number[] = [];
    const magV: number[] = [];
    const phH: number[] = [];
    const phV: number[] = [];
    const ghPts: Array<[number, number]> = [];
    const gvPts: Array<[number, number]> = [];

    for (let i = 0; i < n; i++) {
      const u = i / (n - 1);
      const psi = logPsiAxis ? 0.1 * Math.pow(900, u) : 0.1 + 89.9 * u;
      const r = evaluateGroundReflection(freqHz, psi, epsR, sigma, sigmaHM, false);
      psiArr.push(psi);
      magH.push(r.gammaHMag);
      magV.push(r.gammaVMag);
      phH.push(r.gammaHPhaseDeg);
      phV.push(r.gammaVPhaseDeg);
      ghPts.push([r.gammaH.re, r.gammaH.im]);
      gvPts.push([r.gammaV.re, r.gammaV.im]);
    }
    return { psiArr, magH, magV, phH, phV, ghPts, gvPts };
  }, [freqHz, epsR, sigma, sigmaHM, logPsiAxis]);

  const W = 540;
  const H1 = 160;
  const H2 = 135;
  const padL = 44;
  const padR = 16;
  const padT = 16;
  const padB = 24;
  const plotW = W - padL - padR;

  const xForPsi = (psi: number) => {
    if (logPsiAxis) {
      const u = (Math.log10(Math.max(0.1, psi)) - Math.log10(0.1)) / (Math.log10(90) - Math.log10(0.1));
      return padL + u * plotW;
    }
    return padL + (psi / 90) * plotW;
  };

  const yMag = (m: number) => padT + (H1 - padT - padB) * (1 - Math.max(0, Math.min(1, m)));
  const yPh = (deg: number) => padT + (H2 - padT - padB) * (1 - (deg + 180) / 360);

  const linePath = (ys: number[], yFn: (v: number) => number) =>
    samples.psiArr
      .map((psi, i) => `${i === 0 ? 'M' : 'L'}${xForPsi(psi).toFixed(1)},${yFn(ys[i]).toFixed(1)}`)
      .join(' ');

  const brewX = xForPsi(active.brewster.angleDeg);
  const curX = xForPsi(psiDeg);

  // Complex plane SVG (240 x 240)
  const cw = 250;
  const ch = 250;
  const ccx = cw / 2;
  const ccy = ch / 2;
  const cr = 92;
  const cToScr = (re: number, im: number): [number, number] => [ccx + re * cr, ccy - im * cr];

  const ghLocus = samples.ghPts
    .map(([re, im], i) => {
      const [sx, sy] = cToScr(re, im);
      return `${i === 0 ? 'M' : 'L'}${sx.toFixed(1)},${sy.toFixed(1)}`;
    })
    .join(' ');
  const gvLocus = samples.gvPts
    .map(([re, im], i) => {
      const [sx, sy] = cToScr(re, im);
      return `${i === 0 ? 'M' : 'L'}${sx.toFixed(1)},${sy.toFixed(1)}`;
    })
    .join(' ');
  const [curGhX, curGhY] = cToScr(active.gammaH.re, active.gammaH.im);
  const [curGvX, curGvY] = cToScr(active.gammaV.re, active.gammaV.im);

  const xTicks = logPsiAxis ? [0.1, 1, 5, 15, 45, 90] : [0, 15, 30, 45, 60, 75, 90];

  return (
    <MathProse>
    <div className="sb" id="ch09-s4">
      <div className="sb-h">
        <div className="sb-h-l">
          <span className="sb-tag">S4 · 地面反射</span>
          <span className="sb-title">水平与垂直极化反射系数 Γ_h / Γ_v、伪布鲁斯特角与粗糙度</span>
        </div>
        <div className="sb-h-r">
          <button
            type="button"
            className={`ibtn sm${!logPsiAxis ? ' on' : ''}`}
            onClick={() => setLogPsiAxis(false)}
          >
            线性 ψ 轴
          </button>
          <button
            type="button"
            className={`ibtn sm${logPsiAxis ? ' on' : ''}`}
            onClick={() => setLogPsiAxis(true)}
          >
            对数 ψ 轴（放大掠射）
          </button>
        </div>
      </div>

      <div className="sb-ctrl" style={{ borderBottom: '1px solid var(--c-rule)' }}>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, width: '100%' }}>
          {PRESET_LIST.map((p) => (
            <button
              key={p.id}
              type="button"
              className={`ibtn sm${groundId === p.id ? ' on' : ''}`}
              onClick={() => {
                const gp = GROUND_PRESETS[p.id];
                setGroundId(p.id);
                setEpsR(gp.epsR);
                setSigma(gp.sigma);
              }}
            >
              {p.label}
            </button>
          ))}
          <button
            type="button"
            className="ibtn sm ghost"
            onClick={() => setPsiDeg(Number(active.brewster.angleDeg.toFixed(2)))}
          >
            跳至伪布鲁斯特角 ({active.brewster.angleDeg.toFixed(1)}°)
          </button>
        </div>
      </div>

      <div className="sb-ctrl">
        <div className="ctrl-item">
          <div className="ctrl-top">
            <span>工作频率 f</span>
            <span className="num">
              {freqMhz >= 1000 ? `${(freqMhz / 1000).toFixed(2)} GHz` : `${freqMhz.toFixed(1)} MHz`}
            </span>
          </div>
          <input
            type="range"
            min={0}
            max={Math.log10(30000)}
            step={0.02}
            value={logFreqMhz}
            onChange={(e) => setLogFreqMhz(Number(e.target.value))}
          />
        </div>

        <div className="ctrl-item">
          <div className="ctrl-top">
            <span>掠射角 ψ</span>
            <span className="num">{psiDeg.toFixed(1)}°</span>
          </div>
          <input
            type="range"
            min={0.1}
            max={90}
            step={0.1}
            value={psiDeg}
            onChange={(e) => setPsiDeg(Number(e.target.value))}
          />
        </div>

        <div className="ctrl-item">
          <div className="ctrl-top">
            <span>相对介电常数 ε_r</span>
            <span className="num">{epsR.toFixed(1)}</span>
          </div>
          <input type="range" min={1.5} max={85} step={0.5} value={epsR} onChange={(e) => setEpsR(Number(e.target.value))} />
        </div>

        <div className="ctrl-item">
          <div className="ctrl-top">
            <span>电导率 σ</span>
            <span className="num">{sigma < 0.01 ? sigma.toFixed(4) : sigma.toFixed(3)} S/m</span>
          </div>
          <input
            type="range"
            min={-4}
            max={Math.log10(5)}
            step={0.05}
            value={Math.log10(Math.max(1e-4, sigma))}
            onChange={(e) => setSigma(Math.pow(10, Number(e.target.value)))}
          />
        </div>

        <div className="ctrl-item">
          <div className="ctrl-top">
            <span>地表粗糙度 σ_h</span>
            <span className="num">{sigmaHM.toFixed(2)} m（ρ_s={active.rhoS.toFixed(2)}）</span>
          </div>
          <input type="range" min={0} max={1.5} step={0.01} value={sigmaHM} onChange={(e) => setSigmaHM(Number(e.target.value))} />
        </div>
      </div>

      <div className="sb-b" style={{ padding: 14 }}>
        <div style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1.8fr) minmax(220px, 1fr)', gap: 14, alignItems: 'start' }}>
          {/* Left: Stacked Magnitude & Phase plots */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            {/* Magnitude Plot */}
            <svg
              viewBox={`0 0 ${W} ${H1}`}
              style={{ width: '100%', height: 'auto', display: 'block', background: 'var(--c-paper)', borderRadius: 6, border: '1px solid var(--c-rule)' }}
              role="img"
              aria-label="水平与垂直极化反射系数幅度随掠射角变化曲线"
            >
              {[0, 0.25, 0.5, 0.75, 1].map((v) => {
                const y = yMag(v);
                return (
                  <g key={v}>
                    <line x1={padL} y1={y} x2={W - padR} y2={y} stroke="var(--c-rule)" strokeWidth="0.7" strokeDasharray="3 3" />
                    <text x={padL - 6} y={y + 3.5} textAnchor="end" fontSize="10" fontFamily="var(--f-mono)" fill="var(--c-ink3)">
                      {v.toFixed(2)}
                    </text>
                  </g>
                );
              })}

              {/* Pseudo-Brewster vertical marker */}
              <line x1={brewX} y1={padT} x2={brewX} y2={H1 - padB} stroke="var(--c-phase)" strokeWidth="1.2" strokeDasharray="4 3" />
              <text x={Math.min(W - 88, brewX + 5)} y={padT + 12} fontSize="10" fontFamily="var(--f-mono)" fill="var(--c-phase)">
                ψ_B={active.brewster.angleDeg.toFixed(1)}°
              </text>

              {/* Active psi cursor */}
              <line x1={curX} y1={padT} x2={curX} y2={H1 - padB} stroke="var(--c-ink3)" strokeWidth="1" />

              {/* Curves */}
              <path d={linePath(samples.magH, yMag)} fill="none" stroke="var(--c-beam)" strokeWidth="2" />
              <path d={linePath(samples.magV, yMag)} fill="none" stroke="var(--c-geom)" strokeWidth="2" />

              {/* Dots */}
              <circle cx={curX} cy={yMag(active.gammaHMag)} r="4" fill="var(--c-beam)" />
              <circle cx={curX} cy={yMag(active.gammaVMag)} r="4" fill="var(--c-geom)" />

              {/* Legend */}
              <g transform={`translate(${W - 180}, ${padT + 4})`}>
                <line x1="0" y1="6" x2="16" y2="6" stroke="var(--c-beam)" strokeWidth="2" />
                <text x="20" y="10" fontSize="10.5" fontFamily="var(--f-mono)" fill="var(--c-ink)">|Γ_h|</text>
                <line x1="64" y1="6" x2="80" y2="6" stroke="var(--c-geom)" strokeWidth="2" />
                <text x="84" y="10" fontSize="10.5" fontFamily="var(--f-mono)" fill="var(--c-ink)">|Γ_v|</text>
              </g>
            </svg>

            {/* Phase Plot */}
            <svg
              viewBox={`0 0 ${W} ${H2}`}
              style={{ width: '100%', height: 'auto', display: 'block', background: 'var(--c-paper)', borderRadius: 6, border: '1px solid var(--c-rule)' }}
              role="img"
              aria-label="水平与垂直极化反射系数相位随掠射角变化曲线"
            >
              {[-180, -90, 0, 90, 180].map((deg) => {
                const y = yPh(deg);
                return (
                  <g key={deg}>
                    <line x1={padL} y1={y} x2={W - padR} y2={y} stroke="var(--c-rule)" strokeWidth="0.7" strokeDasharray="3 3" />
                    <text x={padL - 6} y={y + 3.5} textAnchor="end" fontSize="9.5" fontFamily="var(--f-mono)" fill="var(--c-ink3)">
                      {deg}°
                    </text>
                  </g>
                );
              })}

              {xTicks.map((t) => {
                const sx = xForPsi(t);
                return (
                  <text key={t} x={sx} y={H2 - 6} textAnchor="middle" fontSize="9.5" fontFamily="var(--f-mono)" fill="var(--c-ink3)">
                    {t}°
                  </text>
                );
              })}

              <line x1={brewX} y1={padT} x2={brewX} y2={H2 - padB} stroke="var(--c-phase)" strokeWidth="1.2" strokeDasharray="4 3" />
              <line x1={curX} y1={padT} x2={curX} y2={H2 - padB} stroke="var(--c-ink3)" strokeWidth="1" />

              <path d={linePath(samples.phH, yPh)} fill="none" stroke="var(--c-beam)" strokeWidth="1.9" />
              <path d={linePath(samples.phV, yPh)} fill="none" stroke="var(--c-geom)" strokeWidth="1.9" />

              <circle cx={curX} cy={yPh(active.gammaHPhaseDeg)} r="3.8" fill="var(--c-beam)" />
              <circle cx={curX} cy={yPh(active.gammaVPhaseDeg)} r="3.8" fill="var(--c-geom)" />

              <text x={padL + 6} y={padT + 11} fontSize="10" fontFamily="var(--f-mono)" fill="var(--c-ink2)">
                相位 arg Γ（掠射角 ψ → 0° 时两种极化均趋向 ±180°）
              </text>
            </svg>
          </div>

          {/* Right: Complex Gamma Plane Locus */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            <svg
              viewBox={`0 0 ${cw} ${ch}`}
              style={{ width: '100%', height: 'auto', display: 'block', background: 'var(--c-paper)', borderRadius: 6, border: '1px solid var(--c-rule)' }}
              role="img"
              aria-label="复平面反射系数轨迹图"
            >
              <circle cx={ccx} cy={ccy} r={cr} fill="none" stroke="var(--c-rule2)" strokeWidth="1" strokeDasharray="3 3" />
              <circle cx={ccx} cy={ccy} r={cr * 0.5} fill="none" stroke="var(--c-rule)" strokeWidth="0.8" />
              <line x1={ccx - cr - 14} y1={ccy} x2={ccx + cr + 14} y2={ccy} stroke="var(--c-rule2)" strokeWidth="1" />
              <line x1={ccx} y1={ccy - cr - 14} x2={ccx} y2={ccy + cr + 14} stroke="var(--c-rule2)" strokeWidth="1" />

              {/* (-1, 0) Grazing Anchor */}
              <circle cx={ccx - cr} cy={ccy} r="3.5" fill="var(--c-warn)" />
              <text x={ccx - cr + 4} y={ccy - 8} fontSize="9.5" fontFamily="var(--f-mono)" fill="var(--c-warn)">
                −1 (ψ→0)
              </text>
              <text x={ccx + cr - 4} y={ccy - 6} textAnchor="end" fontSize="9.5" fontFamily="var(--f-mono)" fill="var(--c-ink3)">
                +1
              </text>

              <path d={ghLocus} fill="none" stroke="var(--c-beam)" strokeWidth="2" />
              <path d={gvLocus} fill="none" stroke="var(--c-geom)" strokeWidth="2" />

              <circle cx={curGhX} cy={curGhY} r="5" fill="var(--c-beam)" stroke="var(--c-panel)" strokeWidth="1.5" />
              <circle cx={curGvX} cy={curGvY} r="5" fill="var(--c-geom)" stroke="var(--c-panel)" strokeWidth="1.5" />

              <text x="10" y="16" fontSize="10.5" fontFamily="var(--f-mono)" fontWeight="600" fill="var(--c-ink2)">
                复 Γ 平面轨迹
              </text>
            </svg>

            <div className="ro" style={{ fontSize: 12 }}>
              <div className="ro-k">瑞利粗糙度判据 h_crit = λ/(8 sin ψ)</div>
              <div className="ro-v num">
                {active.hCritM > 99 ? `${active.hCritM.toFixed(0)} m` : `${active.hCritM.toFixed(3)} m`}
              </div>
              <div style={{ fontSize: 11, color: sigmaHM <= active.hCritM ? 'var(--c-ok)' : 'var(--c-warn)' }}>
                σ_h / h_crit = {(sigmaHM / Math.max(1e-6, active.hCritM)).toFixed(2)}（
                {sigmaHM <= active.hCritM ? '镜面反射区' : '粗糙漫散射主导，反射衰减'}）
              </div>
            </div>
          </div>
        </div>

        {/* Readout bar */}
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))',
            gap: 8,
            marginTop: 12,
          }}
        >
          <div className="ro">
            <div className="ro-k">水平极化 Γ_h (ψ={psiDeg.toFixed(1)}°)</div>
            <div className="ro-v num" style={{ color: 'var(--c-beam)' }}>
              {active.gammaHMag.toFixed(3)} ∠ {active.gammaHPhaseDeg.toFixed(1)}°
            </div>
          </div>
          <div className="ro">
            <div className="ro-k">垂直极化 Γ_v (ψ={psiDeg.toFixed(1)}°)</div>
            <div className="ro-v num" style={{ color: 'var(--c-geom)' }}>
              {active.gammaVMag.toFixed(3)} ∠ {active.gammaVPhaseDeg.toFixed(1)}°
            </div>
          </div>
          <div className="ro">
            <div className="ro-k">伪布鲁斯特角 ψ_B</div>
            <div className="ro-v num" style={{ color: 'var(--c-phase)' }}>
              {active.brewster.angleDeg.toFixed(2)}°（|Γ_v|_min={active.brewster.minMag.toFixed(3)}）
            </div>
          </div>
          <div className="ro">
            <div className="ro-k">复介电常数 ε_c</div>
            <div className="ro-v num">
              {active.ec.re.toFixed(1)} − j{Math.abs(active.ec.im) >= 10 ? Math.abs(active.ec.im).toFixed(1) : Math.abs(active.ec.im).toFixed(3)}
            </div>
            <div style={{ fontSize: 11, color: 'var(--c-ink3)' }}>
              {Math.abs(active.ec.im) > active.ec.re ? '导电主导（低频/海水）' : '介质主导（高频/陆地）'}
            </div>
          </div>
        </div>
      </div>
    </div>
      </MathProse>
  );
}
