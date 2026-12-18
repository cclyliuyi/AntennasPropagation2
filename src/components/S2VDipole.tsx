import { memo, useMemo } from 'react';
import { computeVDipole, twoWireCancelFactor, vDipolePatternCut, vDipoleRadiationIntensity } from '../kernel/vdipole.ts';
import { straightReference } from '../kernel/dipolePlate.ts';
import { MathProse } from './RichText.tsx';

const referenceNormal = vDipoleRadiationIntensity(180, 0.25, 0, 1, 0);

export interface S2State {
  gamma: number; // 0..180 deg
  armLambda: number; // 0.05..0.75
  s: number; // 0.001..0.5 (active when gamma === 0)
  patternScale: 'linear' | 'db';
  showSamples: boolean;
}

interface S2VDipoleProps {
  state: S2State;
  onChange: (next: Partial<S2State>) => void;
}

const gapPresets = [0.01, 0.005];

function ParallelWires({ s }: { s: number }) {
  // Exaggerate the small gap, preserving a visible 2:1 change at the two study stops.
  const gap = s < .005 ? 12 + 4000*s : s <= .01 ? 6400*s : 64 + 36*Math.log(s/.01)/Math.log(50);
  const mm = Number((300 * s).toFixed(2));
  return <div data-no-math="true" style={{flexBasis:192}}>
    <strong>有限间距双线 · 电流等大反向</strong>
    <svg viewBox="0 0 264 256" role="img" aria-label={`两线沿 x 轴，沿 z 轴相距 ${mm} mm，电流方向相反`}>
      <g stroke="var(--wire-ink)" strokeWidth="1.6" fill="none">
        <path d="M25 53V17m-5 7 5-7 5 7M25 53H74m-7-5 7 5-7 5"/>
        <path d={`M202 ${134-gap/2}h18m-9 0v${gap}m-9 0h18`}/>
      </g>
      {[-1,1].map(sign => <g key={sign} transform={`translate(109 ${134+sign*gap/2})`}>
        <path d="M-79 0H79" stroke="var(--wire-copper)" strokeWidth="5" strokeLinecap="round"/>
        <path transform={`translate(0 ${sign*15}) scale(${-sign} 1)`} d="M-40 0H40M30-6l10 6-10 6"
          fill="none" stroke="var(--wire-blue)" strokeWidth="3" strokeLinejoin="round"/>
      </g>)}
      <g fill="var(--wire-ink)" fontSize="17">
        <text x="37" y="25">+z</text><text x="79" y="58">+x</text>
        <text x="224" y="139" fontStyle="italic">s</text>
        <text x="132" y="237" textAnchor="middle">s = {s.toFixed(4)}λ ≈ {mm} mm</text>
      </g>
    </svg>
    <span>间距夸张示意，蓝箭头表示电流方向</span>
  </div>;
}

function ResidualComparison({ s }: { s: number }) {
  const gaps = gapPresets.includes(s) ? gapPresets : [...gapPresets, s];
  return <div data-no-math="true" style={{width:'100%', maxWidth:530, fontSize:14, color:'var(--wire-ink)'}}>
    <strong>沿 +z 看场幅，固定单线为 1</strong>
    {[0, ...gaps].map(gap => {
      const single = gap === 0;
      const ratio = single ? 1 : twoWireCancelFactor(gap).linear;
      const active = gap === s;
      return <div key={gap} aria-current={active || undefined} style={{
        display:'grid', gridTemplateColumns:'7em minmax(0,1fr) 4em', gap:6, alignItems:'center', marginTop:6,
        color:active ? 'var(--wire-copper)' : 'inherit', fontWeight:active ? 700 : 400,
      }}>
        <span>{active && '当前 '}{single ? '单线' : Number(gap.toFixed(4)) + 'λ'}</span>
        <div aria-hidden="true" style={{background:'var(--wire-tint)', height:10, position:'relative'}}>
          <div style={{width:50 * ratio + '%', height:'100%', background:active ? 'var(--wire-copper)' : 'var(--wire-blue)'}}/>
          <div style={{position:'absolute', left:'50%', top:-2, bottom:-2, borderLeft:'1px solid var(--wire-ink)'}}/>
        </div>
        <span style={{fontFamily:'var(--f-mono)', textAlign:'right'}}>{ratio.toFixed(4)}</span>
      </div>;
    })}
  </div>;
}

export const S2VDipole = memo(function S2VDipole({ state, onChange }: S2VDipoleProps) {
  const metrics = useMemo(
    () => computeVDipole(state.gamma, state.armLambda),
    [state.gamma, state.armLambda]
  );

  const cancel = useMemo(() => twoWireCancelFactor(state.s), [state.s]);

  const patternPts = useMemo(
    () => vDipolePatternCut(state.gamma, state.armLambda, state.s, 180),
    [state.gamma, state.armLambda, state.s]
  );

  const isClosed = state.gamma === 0;
  // Build polar radiation pattern SVG path (x-z plane: +z up, +x right)
  const polarSvg = useMemo(() => {
    const cx = 132;
    const cy = 128;
    const R = 98;
    const dParts: string[] = [];
    const samplePts: Array<{ x: number; y: number }> = [];

    for (let i = 0; i < patternPts.length; i++) {
      const p = patternPts[i];
      let rNorm = p.ampNorm;
      if (state.patternScale === 'db') {
        const db = rNorm > 1e-4 ? 20 * Math.log10(rNorm) : -30;
        rNorm = Math.max(0, (db + 30) / 30);
      }
      // angleRad=0 is +z (up), pi/2 is +x (right)
      const x = cx + rNorm * R * Math.sin(p.angleRad);
      const y = cy - rNorm * R * Math.cos(p.angleRad);
      dParts.push(`${i === 0 ? 'M' : 'L'} ${x.toFixed(1)} ${y.toFixed(1)}`);
      if (i % 6 === 0) samplePts.push({ x, y });
    }
    dParts.push('Z');
    return { d: dParts.join(' '), cx, cy, R, samplePts };
  }, [patternPts, state.patternScale]);

  const sLogMin = Math.log10(0.001);
  const sLogMax = Math.log10(0.5);
  const sPct = ((Math.log10(state.s) - sLogMin) / (sLogMax - sLogMin)) * 100;

  const half = state.gamma * Math.PI / 360;
  const armCm = 30 * state.armLambda;
  const span = 2 * armCm * Math.sin(half);
  const normal = vDipoleRadiationIntensity(state.gamma, state.armLambda, 0, 1, 0) / referenceNormal;
  const peak = Math.abs(Math.sin(2 * Math.PI * state.armLambda));
  const quarter = state.armLambda === 0.25;
  const resistanceOk = metrics.rRadOhm >= 48 && metrics.rRadOhm <= 52;
  const spareMm = (12-span)*10;
  const feedback = !quarter ? '臂长变了。要比较支架方案，请把单臂调回 0.25λ。'
    : !resistanceOk ? (metrics.rRadOhm < 48 ? '电阻低于 48 Ω，试着张开一些。' : '电阻高于 52 Ω，试着收拢一些。')
    : span > 12 ? '电阻通过初筛，但跨度超过了 12 cm。'
    : '两项都合格。';

  // The two ends and the bracket use the same centimetre scale.
  const scale = 98 / Math.max(7.5, armCm);
  const dx = armCm * Math.cos(half) * scale;
  const dz = span / 2 * scale;
  const limit = 6 * scale;
  return (
    <MathProse>
      <div className="sb" id="sb-S2">
        <div className="sb-head">
          <span className="sb-id">S2</span>
          <span className="sb-title">V 形振子的张角与辐射功率</span>
          <span className="sp"/>
          <button type="button" className="wire-reset" onClick={() => onChange({
            gamma: 180, armLambda: 0.25, s: 0.01, patternScale: 'linear', showSamples: false
          })}>复位到拉直</button>
        </div>
        <div className="sb-body cols-2">
          <div className="sb-main">
            <div className="wire-plots" style={isClosed ? {flexWrap:'wrap'} : undefined}>
              {isClosed ? <ParallelWires s={state.s}/> : <div>
                <strong>两端跨度 {span.toFixed(2)} cm</strong>
                <svg viewBox="0 0 222 256" role="img" aria-label={`张角 ${state.gamma}°，两端相距 ${span.toFixed(2)} cm，支架上限 12 cm`}>
                  <g transform="translate(50 128)">
                    <rect x="-23" y={-limit} width="150" height={2*limit} fill="var(--wire-tint)"/>
                    {[-1,1].map(sign => <g key={sign}>
                      <path d={`M-23 ${sign*limit}H127`} stroke="var(--wire-blue)" strokeDasharray="4 3"/>
                      <path d={`M0 0L${dx} ${sign*dz}`} stroke="var(--wire-copper)" strokeWidth="5" strokeLinecap="round"/>
                      <path d={`M${dx} ${sign*dz}H145`} stroke="var(--wire-ink)" strokeDasharray="2 3"/>
                      <circle cx={dx} cy={sign*dz} r="4" fill="var(--wire-copper)"/>
                    </g>)}
                    <path d={`M138 ${-dz}h14m-7 0V${dz}m-7 0h14`} stroke="var(--wire-ink)"/>
                    <circle r="5" fill="var(--wire-paper)" stroke="var(--wire-copper)" strokeWidth="2"/>
                  </g>
                </svg>
                <span>蓝虚线之间为 12 cm</span>
              </div>}
              <div style={isClosed ? {flexBasis:192} : undefined}>
                <strong>{isClosed ? '双线方向图 · 按本档峰值归一' : 'x–z 平面的相对场幅'}</strong>
                <svg viewBox="0 0 264 256" role="img" aria-label="按当前切面最大场幅归一化的方向图">
                  {[1/3, 2/3, 1].map(r => <circle key={r} cx={polarSvg.cx} cy={polarSvg.cy} r={polarSvg.R*r}
                    fill="none" stroke="var(--wire-grid)" strokeDasharray={r < 1 ? '3 3' : undefined}/>)}
                  <path d="M24 128H240M132 20V236" stroke="var(--wire-grid)"/>
                  <path d={polarSvg.d} fill="var(--wire-tint)" stroke="var(--wire-blue)" strokeWidth="2.5"/>
                  {state.showSamples && polarSvg.samplePts.map((pt, i) =>
                    <circle key={i} cx={pt.x} cy={pt.y} r="2.2" fill="var(--wire-copper)"/>)}
                  <g fill="var(--wire-ink)" fontSize="15" fontFamily="var(--f-mono)">
                    <text x="138" y="21">+z</text><text x="240" y="132">+x</text>
                  </g>
                </svg>
                <span>{state.patternScale === 'linear' ? '中心为 0，外圈为 1' : '中心 −30 dB，外圈 0 dB'}{isClosed && '，只比较形状'}</span>
              </div>
            </div>
            {isClosed && <ResidualComparison s={state.s}/>}
            <div className="wire-view">
              <div className="seg">
                <button type="button" aria-pressed={state.patternScale === 'linear'} onClick={() => onChange({patternScale:'linear'})}>线性</button>
                <button type="button" aria-pressed={state.patternScale === 'db'} onClick={() => onChange({patternScale:'db'})}>dB</button>
              </div>
              <label className="chk"><input type="checkbox" checked={state.showSamples}
                onChange={e => onChange({ showSamples: e.target.checked })}/>显示采样点</label>
            </div>
          </div>
          <div className="sb-side">
            <div className="sl" data-tok="geom">
              <label htmlFor="s2-gamma">张角 γ</label>
              <input id="s2-gamma" type="range" min={0} max={180} step={1} value={state.gamma}
                aria-valuetext={state.gamma + '°'} style={{ ['--p' as string]: `${(state.gamma / 180) * 100}%` }}
                onChange={e => onChange({ gamma: +e.target.value })}/>
              <output>{state.gamma}°</output>
            </div>
            <div className="wire-presets">
              {[180, 107, 106, 105, 104, 90, 60, 30, 0].map(g =>
                <button key={g} type="button" aria-pressed={state.gamma === g} onClick={() => onChange({ gamma:g })}>{g}°</button>)}
            </div>
            <div className="sl" data-tok="geom">
              <label htmlFor="s2-arm">单臂长</label>
              <input id="s2-arm" type="range" min={0.05} max={0.75} step={0.01} value={state.armLambda}
                style={{ ['--p' as string]: `${((state.armLambda - 0.05) / 0.7) * 100}%` }}
                onChange={e => onChange({ armLambda: +e.target.value })}/>
              <output>{state.armLambda.toFixed(2)}λ</output>
            </div>
            {isClosed ? <>
              <div className="sl" data-tok="geom">
                <label htmlFor="s2-s">线间距</label>
                <input id="s2-s" type="range" min={sLogMin} max={sLogMax} step={0.001} value={Math.log10(state.s)}
                  aria-valuetext={state.s.toFixed(3)+'λ'} style={{ ['--p' as string]: `${sPct}%` }}
                  onChange={e => onChange({ s: 10 ** +e.target.value })}/>
                <output>{state.s.toFixed(3)}λ</output>
              </div>
              <div className="wire-presets">
                {gapPresets.map(s => <button key={s} type="button" aria-pressed={state.s === s}
                  onClick={() => onChange({ s })}>{s}λ</button>)}
              </div>
              <div className="wire-feedback">开头的两臂完全重合。这里沿 z 轴把两线分开。依次点 0.01λ 和 0.005λ，方向图看起来几乎一样，固定标尺上的场幅条缩短了多少？</div>
              <div className="ro">
                <span className="k">沿 z 轴的残余场幅比</span>
                <span className="v">{cancel.linear.toFixed(4)}</span>
                <span className="s">相对单线 {cancel.db.toFixed(2)} dB。{state.s < 0.1 ? `小间距近似值 2πs/λ ≈ ${cancel.smallAngleApprox.toFixed(4)}。` : '间距较大，用正弦式计算。'}</span>
              </div>
            </> : <>
              <div className="ro-list">
                <div className="ro">
                  <span className="k">法向强度</span>
                  <span className="v">{(100*normal).toFixed(1)}%</span>
                </div>
                <div className="ro">
                  <span className="k">总辐射功率</span>
                  <span className="v">{metrics.pRadW.toFixed(2)} W</span>
                  <span className="s">总功率占比 {(100*metrics.pRadW/straightReference.pRadW).toFixed(1)}%。两项都以拉直的半波振子为基准。</span>
                </div>
                <div className="ro">
                  <span className="k">辐射电阻</span>
                  <span className="v">{Number.isFinite(metrics.rRadOhm) ? metrics.rRadOhm.toFixed(2)+' Ω' : '无法折算'}</span>
                  <span className="s">{Number.isFinite(metrics.rRadOhm) ? '为半波直振子电阻的 ' + metrics.pctOfHalfWaveDipole.toFixed(1)+'%' : '馈点位于电流节点，电流为零。'}</span>
                </div>
                <div className="ro"><span className="k">两端跨度</span><span className="v">{span.toFixed(2)} cm</span></div>
              </div>
              <div className="wire-feedback" role="status">{feedback}
                {quarter && resistanceOk && <div>{spareMm<0
                  ? '支架还差 '+(-spareMm).toFixed(2)+' mm。'
                  : <>安装空间还剩 <b>{spareMm.toFixed(2)} mm</b>。{spareMm>=1.5
                    ? '能再留出 1.5 mm 装配余量。' : '若要另留 1.5 mm，试试收拢一度。'}</>}</div>}
              </div>
            </>}
          </div>
        </div>
        <div className="sb-foot">
          波长 30 cm。细导线上的电流按正弦分布，幅度系数为 1 A。{!isClosed && <>馈点电流峰值 {peak.toFixed(3)} A。方向性系数 D = {metrics.directivity.toFixed(3)}。</>}
          第 4 章会讨论这个模型的适用范围。
        </div>
      </div>
    </MathProse>
  );
});
