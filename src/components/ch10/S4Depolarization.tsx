import { useEffect, useMemo, useState } from 'react';
import { RotateCcw } from 'lucide-react';
import { slantRainAttenuation, twoAxisDepol, type DepolIncidentType } from '../../kernel/propAtmo/index';
import { useDesign, DesignBar } from '../../chapters/ch10/design.tsx';
import { LabExpand } from '../ch04/LabExpand.tsx';
import './atmosphere-labs.css';
import { MathProse } from '../RichText.tsx';

export interface S4ExternalPreset {
  seq: number;
  dADb?: number;
  dPhiDeg?: number;
  pol?: DepolIncidentType;
  tauDeg?: number;
}

interface S4DepolarizationProps {
  externalPreset?: S4ExternalPreset | null;
}

export function S4Depolarization({ externalPreset }: S4DepolarizationProps) {
  const [dADb, setDADb] = useState(1.0);
  const [dPhiDeg, setDPhiDeg] = useState(5.0);
  const { d, edit } = useDesign('sat');
  const sharedLoss = useMemo(() => slantRainAttenuation({ ...d, pList: [.01] }).A001, [d]);
  const [circular, setCircular] = useState<'rhcp'|'lhcp'>('rhcp');
  const pol = d.pol === 'C' ? circular : 'linear';
  const [tilt, setTilt] = useState(10); // angle of the short axis away from the vertical
  const [phase, setPhase] = useState(0);
  const [flattening, setFlattening] = useState(50);
  // Interpolate between three illustrative states, never infer drop geometry from measured rain loss.
  const shape = (percent: number) => {
    setFlattening(percent);
    setDADb(percent <= 50 ? percent / 50 : 1 + (percent - 50) / 25);
    setDPhiDeg(percent <= 50 ? percent / 10 : 5 + (percent - 50) * .3);
  };
  const alpha = 90 - tilt;
  const tauDeg = d.pol === 'H' ? -alpha : tilt;
  const sphere = dADb === 0 && dPhiDeg === 0;
  const setPol = (next: DepolIncidentType) => {
    if (next !== 'linear') setCircular(next);
    edit({ pol: next === 'linear' ? 'V' : 'C' });
  };

  useEffect(() => {
    if (!externalPreset) return;
    if (typeof externalPreset.dADb === 'number') setDADb(externalPreset.dADb);
    if (typeof externalPreset.dPhiDeg === 'number') setDPhiDeg(externalPreset.dPhiDeg);
    if (externalPreset.dADb != null || externalPreset.dPhiDeg != null) setFlattening(50);
    if (externalPreset.pol) setPol(externalPreset.pol);
    if (typeof externalPreset.tauDeg === 'number') setTilt(externalPreset.tauDeg);
  }, [externalPreset]);

  const res = useMemo(() => twoAxisDepol(dADb, dPhiDeg, pol, tauDeg), [dADb, dPhiDeg, pol, tauDeg]);
  const circRef = useMemo(() => twoAxisDepol(dADb, dPhiDeg, 'rhcp', 45), [dADb, dPhiDeg]);

  // Build polarization ellipse points for incident vs output wave
  const ellipsePaths = useMemo(() => {
    const cx = 110;
    const cy = 100;
    const R = 74;

    const buildEllipse = (exMag: number, eyMag: number, dPhase: number) => {
      const pts: string[] = [];
      const norm = Math.max(1e-6, Math.hypot(exMag, eyMag));
      for (let i = 0; i <= 72; i++) {
        const wt = (2 * Math.PI * i) / 72;
        const x = (exMag / norm) * Math.cos(wt);
        const y = (eyMag / norm) * Math.cos(wt + dPhase);
        pts.push(`${i === 0 ? 'M' : 'L'} ${(cx + x * R).toFixed(1)} ${(cy - y * R).toFixed(1)}`);
      }
      return pts.join(' ') + ' Z';
    };

    const incPath =
      pol === 'linear'
        ? buildEllipse(Math.cos((tauDeg * Math.PI) / 180), Math.sin((tauDeg * Math.PI) / 180), 0)
        : buildEllipse(Math.SQRT1_2, Math.SQRT1_2, pol === 'rhcp' ? -Math.PI / 2 : Math.PI / 2);

    const outPath = buildEllipse(
      res.outState.exMag,
      res.outState.eyMag,
      res.outState.deltaPhaseRad,
    );

    return { incPath, outPath };
  }, [pol, tauDeg, res]);

  const wt = phase * Math.PI/180;
  const { exMag, eyMag, deltaPhaseRad } = res.outState;
  const r = 74 / Math.max(1e-6, Math.hypot(exMag, eyMag));
  const tipX = 110 + r * exMag * Math.cos(wt);
  const tipY = 100 - r * eyMag * Math.cos(wt + deltaPhaseRad);
  const leakage = Number.isFinite(res.xpdExactDb) ? 100 * 10**(-res.xpdExactDb / 10) : 0;
  const fmtXpd = (v: number) => (Number.isFinite(v) ? `${v.toFixed(2)} dB` : '∞（无交叉极化）');

  return (
    <MathProse>
    <div className="sandbox sbx atm-lab" id="sandbox-S4">
      <div className="sb-h">
        <div className="sb-title">
          <span className="tag">S4</span>
          <span>雨致去极化与 XPD 核验台（双轴各向异性雨滴模型）</span>
        </div>
        <div className="sb-acts">
          <LabExpand />
          <button
            type="button"
            className="ibtn sm"
            onClick={() => {
              shape(50);
              setPol('rhcp');
              setTilt(10);
              setPhase(0);
            }}
          >
            <RotateCcw size={12} /> 复位
          </button>
        </div>
      </div>

      <DesignBar scope="sat" />
      <div className="atm-note">S3 共用 {d.fGhz} GHz、仰角 {d.elDeg}° 和极化 {d.pol}，年超越概率 0.01% 对应的雨衰为 <b>{sharedLoss.toFixed(2)} dB</b>。切换极化会重算雨衰。单独改变下图雨滴形状，只检验两个端口间的泄漏。</div>
      <div className="atm-lever">
        <span data-no-math="true">XPD　<b>{fmtXpd(res.xpdExactDb)}</b>　·　正交端口功率为期望端口的 {leakage.toPrecision(3)}%</span>
        <button type="button" className="ibtn sm" aria-pressed={sphere}
          onClick={() => shape(0)}>球形 · 两轴相同</button>
        <button type="button" className="ibtn sm" aria-pressed={dADb === 1 && dPhiDeg === 5}
          onClick={() => shape(50)}>扁平 · 1 dB、5°</button>
        <button type="button" className="ibtn sm" aria-pressed={dADb === 3 && dPhiDeg === 20}
          onClick={() => shape(100)}>加大差异 · 3 dB、20°</button>
      </div>
      {/* Incident polarization switcher */}
      <div
        style={{
          padding: '8px 16px',
          borderBottom: '1px solid var(--c-rule)',
          background: 'var(--c-sunk)',
          display: 'flex',
          alignItems: 'center',
          gap: 8,
          flexWrap: 'wrap',
        }}
      >
        <span style={{ fontSize: 12, color: 'var(--c-ink3)' }}>入射极化：</span>
        {(['rhcp', 'lhcp'] as const).map(hand =>
          <button key={hand} type="button" className={`ibtn sm${pol === hand ? ' active' : ''}`} onClick={() => setPol(hand)}>
            {hand === 'rhcp' ? '右旋圆极化 (RHCP)' : '左旋圆极化 (LHCP)'}
          </button>)}
        {(['H', 'V'] as const).map(p =>
          <button key={p} type="button" className={`ibtn sm${d.pol === p ? ' active' : ''}`} onClick={() => edit({ pol: p })}>
            {p === 'H' ? '水平线极化 H' : '垂直线极化 V'}
          </button>)}
        {pol === 'linear' && <div className="atm-lever">
          <span>与短轴夹角</span>
          {[0,10,45,90].map(a => <button key={a} type="button" className="ibtn sm"
            aria-label={`τ=${a}°`} aria-pressed={Math.abs(tauDeg) === a} onClick={() => setTilt(d.pol === 'H' ? 90 - a : a)}>
            τ={a}°
          </button>)}
        </div>}
      </div>

      {/* 3-panel visual: Oblate Raindrop | Polarization Ellipse | Exact vs Approx Reconciliation */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'minmax(200px, 1fr) minmax(220px, 1.05fr) minmax(240px, 1.15fr)',
          gap: 0,
        }}
        className="ch10-s4-grid"
      >
        {/* Left: Oblate raindrop schematic */}
        <div style={{ padding: '12px', borderRight: '1px solid var(--c-rule)', background: 'var(--c-paper)', textAlign: 'center' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 4 }}>
            <span style={{ fontSize: 12, fontWeight: 600 }}>雨滴主轴与入射电场</span>
            <span className="tag-badge" style={{ fontSize: 10 }}>示意</span>
          </div>
          <svg role="img" aria-label="雨滴主轴与入射极化方向" className="atm-drop" viewBox="0 0 220 190" style={{ width: '100%', maxWidth: 230, height: 'auto', margin: '0 auto', display: 'block' }}>
            <defs>
              <radialGradient id="drop10" cx=".25" cy=".21" r=".92">
                <stop offset="0%" stopColor="#f6fbff" />
                <stop offset="65%" stopColor="#c7e7f7"/>
                <stop offset="100%" stopColor="#8dc0e2"/>
              </radialGradient>
            </defs>
            <g transform={`rotate(${-alpha} 110 94)`}>
              <ellipse rx={53 - (sphere ? 0 : .20*flattening)} ry={53 + (sphere ? 0 : .18*flattening)} cx="110" cy="94"
                fill="url(#drop10)" stroke="#276c9e" strokeWidth="1.5" />
              <path d="M30 94 H190" stroke="#225980" strokeWidth="1.8" strokeDasharray="5 4"/>
              <path d="M110 14 V174" stroke="#ab531b" strokeWidth="1.8" strokeDasharray="5 4"/>
            </g>
            {pol === 'linear' ? <path d={d.pol === 'H' ? 'M39 94H181' : 'M110 23V165'} stroke="#05684f" strokeWidth="3" />
              : <circle cx="110" cy="94" r="56" fill="none" stroke="#05684f" strokeWidth="2" />}
            <text x="110" y="188" textAnchor="middle" fontSize="11" fill="#076146">入射 E · {pol === 'linear' ? `与短轴夹角 ${Math.abs(tauDeg)}°` : '两轴等幅'}</text>
          </svg>
          <div className="atm-key"><span style={{color:'var(--c-beam)'}}>蓝虚线 · 轴 1 参考</span>
            <span style={{color:'var(--c-efield)'}}>橙虚线 · 轴 2 额外衰减</span>
          </div>
          <label className="ctrl">从球形到扁平 · 联动两轴差值
            <input type="range" min={0} max={100} step={5} value={sphere ? 0 : flattening} onChange={e=>shape(Number(e.target.value))}/>
          </label>
          <label className="ctrl">转动雨滴 · 轴 1 偏离竖直 {tilt}°
            <input type="range" min={0} max={90} step={1} value={tilt} onChange={e=>setTilt(Number(e.target.value))}/>
          </label>
        </div>

        {/* Middle: Incident vs Output Polarization Ellipse */}
        <div style={{ padding: '12px', borderRight: '1px solid var(--c-rule)', background: 'var(--c-paper)', textAlign: 'center' }}>
          <div style={{ fontSize: 12, fontWeight: 600, marginBottom: 4 }}>
            入射虚线与出射实线 · 分别归一化
          </div>
          <svg viewBox="0 0 220 200" style={{ width: '100%', maxWidth: 230, height: 'auto', margin: '0 auto', display: 'block' }}>
            <line x1="20" y1="100" x2="200" y2="100" stroke="var(--c-rule)" strokeWidth="1" />
            <line x1="110" y1="16" x2="110" y2="184" stroke="var(--c-rule)" strokeWidth="1" />
            <circle cx="110" cy="100" r="74" fill="none" stroke="var(--c-rule)" strokeWidth="1" strokeDasharray="2 3" />
            <g transform={`rotate(${-alpha} 110 100)`}>
            {/* Incident ellipse */}
            <path d={ellipsePaths.incPath} fill="none" stroke="var(--c-ink3)" strokeWidth="1.8" strokeDasharray="5 4" />
            {/* Output ellipse */}
            <path d={ellipsePaths.outPath} fill="var(--c-phase)" fillOpacity="0.12" stroke="var(--c-phase)" strokeWidth="2.6" />
            <path d={`M110 100L${tipX} ${tipY}`} stroke="var(--c-phase)" strokeWidth="2"/>
            <circle cx={tipX} cy={tipY} r={4} fill="var(--c-phase)" />
            </g>
            <text x="110" y="194" textAnchor="middle" fontSize="10.5" fill="var(--c-ink2)" className="num">
              出射轴比 AR = {res.outState.axialRatioDb >= 60 ? '≥ 60 dB（近线极化）' : `${res.outState.axialRatioDb.toFixed(2)} dB`}
            </text>
          </svg>
          <label className="ctrl">慢看出射电场 · 相位 {phase}°
            <input type="range" min={0} max={360} step={1} value={phase} onChange={e=>setPhase(Number(e.target.value))}/>
          </label>
        </div>

        {/* Right: Reconciliation Card (A6) */}
        <div style={{ padding: '12px 14px', background: 'var(--c-sunk)', display: 'flex', flexDirection: 'column', justifyContent: 'space-between', gap: 10 }}>
          <div>
            <div style={{ fontSize: 12, fontWeight: 600, color: 'var(--c-ink)', marginBottom: 6 }}>
              两轴传输差异会泄漏多少功率？
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 6, fontSize: 12.5 }}>
              <div style={{ background: 'var(--c-paper)', padding: '8px 10px', borderRadius: 6, border: '1px solid var(--c-rule)' }}>
                <div style={{ fontSize: 11, color: 'var(--c-ink3)' }}>双轴精确式 XPD</div>
                <div className="num" style={{ fontSize: 20, fontWeight: 700, color: res.xpdExactDb < 20 ? 'var(--c-warn)' : 'var(--c-phase)' }}>
                  {fmtXpd(res.xpdExactDb)}
                </div>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', padding: '4px 2px' }}>
                <span style={{ color: 'var(--c-ink2)' }}>小量近似（|Δ|={res.deltaComplexMag.toFixed(4)}）：</span>
                <strong className="num">{fmtXpd(res.xpdApproxDb)}</strong>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', padding: '4px 2px' }}>
                <span style={{ color: 'var(--c-ink2)' }}>同极化附加损耗：</span>
                <strong className="num">{res.coLossDb.toFixed(2)} dB</strong>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', padding: '4px 2px' }}>
                <span style={{ color: 'var(--c-ink2)' }}>圆极化基准参考：</span>
                <strong className="num">{fmtXpd(circRef.xpdExactDb)}</strong>
              </div>
            </div>
          </div>

          <div
            style={{
              fontSize: 11.5,
              lineHeight: '17px',
              padding: '7px 9px',
              borderRadius: 6,
              background: res.xpdExactDb < 20 ? 'color-mix(in srgb, var(--c-warn) 12%, var(--c-paper))' : 'var(--c-paper)',
              border: '1px solid var(--c-rule)',
              color: 'var(--c-ink2)',
            }}
          >
            正交端口收到的泄漏功率约为同极化端口功率的 <strong>{leakage === 0 ? '0' : leakage.toPrecision(3)}%</strong>。
            {sphere ? '两轴响应相同，不改变极化。'
              : pol !== 'linear' ? '旋转雨滴试试。圆极化在两轴上始终等幅，XPD 不随主轴方向改变。'
              : leakage === 0 ? '电场沿一条主轴，没有另一分量与它产生相对变化。'
              : '电场在两轴上都有投影。将一条主轴转到与入射电场平行，看看泄漏还在不在。'}
          </div>
        </div>
      </div>

      {/* Sliders */}
      <div className="ctrl-grid" style={{ padding: '12px 16px', borderTop: '1px solid var(--c-rule)' }}>
        <label className="ctrl">
          <span>
            差分衰减 ΔA <strong className="num">{dADb.toFixed(2)} dB</strong>
          </span>
          <input type="range" min={0} max={5} step={0.1} value={dADb} onChange={(e) => { if (sphere) setFlattening(50); setDADb(Number(e.target.value)); }} />
        </label>
        <label className="ctrl">
          <span>
            差分相移 Δφ <strong className="num">{dPhiDeg.toFixed(1)}°</strong>
          </span>
          <input type="range" min={0} max={40} step={0.5} value={dPhiDeg} onChange={(e) => { if (sphere) setFlattening(50); setDPhiDeg(Number(e.target.value)); }} />
        </label>
      </div>
      <div className="atm-note">
        极化随共享设计变化。形状滑块在三组示例之间插值，单独调整差值可分离衰减和相移的作用。ΔA、Δφ 是沿整段雨路的轴间差异，
        无法由 S3 的总雨衰单独确定。若两路正交信号等功率、干扰仅来自这对极化的串扰，可用 XPD 估算载干比。
      </div>
    </div>
      </MathProse>
  );
}
