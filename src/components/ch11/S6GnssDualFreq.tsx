import { memo, useEffect, useMemo, useState, type PointerEvent } from 'react';
import { GNSS_FREQS_MHZ, evalGnssLink } from '../../kernel/propIono/index.ts';
import { MathProse } from '../RichText.tsx';

import { shellDrawing } from './groundLink.ts';
import './groundLink.css';

export type GnssBandPair = 'L1L2' | 'L1L5' | 'B1CB2a';

interface S6GnssDualFreqProps {
  globalVtecTecu: number;
  followRevision?: number;
  externalPreset?: {
    vtecTecu?: number;
    elevDeg?: number;
    bandPair?: GnssBandPair;
    showNoise?: boolean;
    applyIf?: boolean;
    seq?: number;
  } | null;
}

export const S6GnssDualFreq = memo(function S6GnssDualFreq({ globalVtecTecu, externalPreset, followRevision }: S6GnssDualFreqProps) {
  const [vtecTecu, setVtecTecu] = useState(50);
  const [useGlobalVtec, setUseGlobalVtec] = useState(true);
  const [elevDeg, setElevDeg] = useState(90);
  const [bandPair, setBandPair] = useState<GnssBandPair>('L1L2');
  const [sigmaCodeM, setSigmaCodeM] = useState(0.3);
  const [applyIf, setApplyIf] = useState(false);
  const [showNoise, setShowNoise] = useState(false);

  const [weight, setWeight] = useState(.5);
  const [sample, setSample] = useState(0);

  useEffect(() => { setUseGlobalVtec(true); }, [followRevision]);

  useEffect(() => {
    if (!externalPreset) return;
    if (externalPreset.vtecTecu !== undefined) {
      setUseGlobalVtec(false);
      setVtecTecu(externalPreset.vtecTecu);
    }
    if (externalPreset.elevDeg !== undefined) setElevDeg(externalPreset.elevDeg);
    if (externalPreset.bandPair !== undefined) setBandPair(externalPreset.bandPair);
    if (externalPreset.showNoise !== undefined) setShowNoise(externalPreset.showNoise);
    if (externalPreset.applyIf !== undefined) setApplyIf(externalPreset.applyIf);
  }, [externalPreset]);

  const activeVtec = useGlobalVtec ? globalVtecTecu : vtecTecu;
  const f1Mhz = GNSS_FREQS_MHZ.L1;
  const f2Mhz = bandPair === 'L1L2' ? GNSS_FREQS_MHZ.L2 : GNSS_FREQS_MHZ.L5;
  const f1Short = bandPair === 'B1CB2a' ? 'B1C' : 'L1';
  const f2Label =
    bandPair === 'L1L2'
      ? 'L2 (1227.60 MHz)'
      : bandPair === 'B1CB2a'
        ? 'B2a (1176.45 MHz)'
        : 'L5 (1176.45 MHz)';

  const evalRes = useMemo(
    () =>
      evalGnssLink({
        vtecTecu: activeVtec,
        elevDeg,
        hShellKm: 350,
        f1Mhz,
        f2Mhz,
        sigmaCodeM,
        seed: 202611,
        numSamples: 32,
      }),
    [activeVtec, elevDeg, f1Mhz, f2Mhz, sigmaCodeM],
  );

  const { center, radius, shell, rx, ipp, sat } = shellDrawing(elevDeg);
  const second = f2Label.split(' ')[0];
  const { f1, f2, combo, samples, sigmaIfM } = evalRes;
  const adjustElevation = (event:PointerEvent<SVGSVGElement>) => {
    const matrix = event.currentTarget.getScreenCTM();
    if (!matrix) return;
    const {x,y} = new DOMPoint(event.clientX,event.clientY).matrixTransform(matrix.inverse());
    const angle = Math.atan2(rx.y-y,x-rx.x)*180/Math.PI;
    setElevDeg(Math.min(90,Math.max(5,Math.round(angle/5)*5)));
  };
  const trialBias = weight*f1.codeDelayM+(1-weight)*f2.codeDelayM;
  const current = samples[sample];
  const code1 = showNoise ? current.err1M : f1.codeDelayM;
  const code2 = showNoise ? current.err2M : f2.codeDelayM;
  const weighted1 = combo.a1 * code1;
  const weighted2 = combo.a2 * code2;
  const output = applyIf ? (showNoise ? current.errIfM : 0) : code1;
  const signed = (m: number) => (m > 0.00001 ? '+' : '') + m.toFixed(2) + ' m';
  const widest = Math.max(...samples.flatMap(s => [Math.abs(s.err1M), Math.abs(s.err2M), Math.abs(s.errIfM)]));
  // Keep the ruler unchanged when switching correction and noise on/off.
  const span = Math.max(5, Math.ceil(Math.max(widest, f2.codeDelayM) / 5) * 5);
  const x = (m: number) => 164 + m / span * 138;
  const measuredStec = (code2 - code1) * combo.tecuPerMeterDiff;
  const currentSigma = applyIf ? sigmaIfM : sigmaCodeM;
  const expectedRms = Math.hypot(f1.codeDelayM, sigmaCodeM);

  return (
    <MathProse>
    <div className="sbx ground-link" id="sandbox-S6">
      <div className="sbx-h">
        <span className="tag-badge">S6 · GNSS 双频无电离层校正台</span>
        <span className="tag-badge warn">模型剖面 · 薄壳 350 km</span>
        <span style={{ flex: 1 }} />
        <div className="seg">
          <button type="button" aria-pressed={bandPair === 'L1L2'} onClick={() => setBandPair('L1L2')}>
            L1 / L2
          </button>
          <button type="button" aria-pressed={bandPair === 'L1L5'} onClick={() => setBandPair('L1L5')}>
            L1 / L5
          </button>
          <button type="button" aria-pressed={bandPair === 'B1CB2a'} onClick={() => setBandPair('B1CB2a')}>
            北斗 B1C / B2a
          </button>
        </div>
      </div>

      <div className="gl-guide">
        <span>只改仰角，比较同一垂直电子含量下的单频偏差。切换「50 TECU · 天顶」会同时设定含量和仰角。</span>
        <button className="ibtn sm" type="button" aria-pressed={useGlobalVtec} onClick={() => setUseGlobalVtec(true)}>共享剖面</button>
        <button className="ibtn sm" type="button" onClick={() => {
          setUseGlobalVtec(false); setVtecTecu(50); setElevDeg(90);
        }}>50 TECU · 天顶</button>
        <button className="ibtn sm" type="button" aria-pressed={elevDeg === 30} onClick={() => setElevDeg(30)}>仰角 30°</button>
        <button className="ibtn sm" type="button" aria-pressed={elevDeg === 90} onClick={() => setElevDeg(90)}>只回天顶</button>
        <button className="ibtn sm" type="button" onClick={() => {
          setUseGlobalVtec(true); setElevDeg(90); setVtecTecu(50); setBandPair('L1L2');
          setSigmaCodeM(0.3); setShowNoise(false); setSample(0); setWeight(.5); setApplyIf(false);
        }}>复位</button>
        <output>{f1Short} 码偏差（不含噪声）　天顶 {(f1.codeDelayM / evalRes.mappingFactor).toFixed(2)} m　当前 {f1.codeDelayM.toFixed(2)} m</output>
      </div>
      {/* Controls */}
      <div style={{ padding: '10px 14px', borderBottom: '1px solid var(--c-rule)', display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(175px, 1fr))', gap: 10 }}>
        <label className="sl">
          <span className="lb">
            <span>VTEC（{useGlobalVtec ? '共享' : '手动'}）</span>
            <b className="num">{activeVtec.toFixed(1)} TECU</b>
          </span>
          <input
            type="range"
            min={0}
            max={Math.max(150, Math.ceil(activeVtec))}
            step={1}
            value={activeVtec}
            onChange={(e) => {
              setUseGlobalVtec(false);
              setVtecTecu(parseFloat(e.target.value));
            }}
          />
        </label>
        <label className="sl" data-tok="geom">
          <span className="lb">
            <span>卫星仰角 θ_e</span>
            <b className="num">{elevDeg}°（映射 ×{evalRes.mappingFactor.toFixed(2)}）</b>
          </span>
          <input type="range" min={5} max={90} step={5} value={elevDeg} onChange={(e) => setElevDeg(parseInt(e.target.value, 10))} />
        </label>
        <label className="sl">
          <span className="lb">
            <span>单频测距噪声 σ</span>
            <b className="num">{sigmaCodeM.toFixed(2)} m</b>
          </span>
          <input type="range" min={0.05} max={2.0} step={0.05} value={sigmaCodeM} onChange={(e) => setSigmaCodeM(parseFloat(e.target.value))} />
        </label>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
          <button type="button" className={`ibtn sm${applyIf ? ' pri' : ''}`} aria-pressed={applyIf} onClick={() => setApplyIf((v) => !v)}>
            {applyIf ? '停用双频组合' : '启用双频组合'}
          </button>
          <label style={{ display: 'inline-flex', alignItems: 'center', gap: 5, fontSize: 12, cursor: 'pointer' }}>
            <input type="checkbox" checked={showNoise} onChange={(e) => setShowNoise(e.target.checked)} />
            <span>显示噪声样本</span>
          </label>
        </div>
      </div>

      {/* Three-column stage */}
      <div className="ch11-s6-grid" style={{ padding: 14 }}>
        <div className="gl-station">
          <div className="gl-pair"><strong>信号穿过多少电子？</strong>
            <button type="button" className="ibtn sm" onClick={() => {
              if (useGlobalVtec) setVtecTecu(activeVtec);
              setUseGlobalVtec(!useGlobalVtec);
            }}>{useGlobalVtec ? '锁定当前 VTEC' : '取全局剖面 VTEC'}</button>
          </div>
          <svg viewBox="0 0 310 207" role="img" aria-label="卫星仰角和射线穿过薄壳的位置示意图"
            style={{touchAction:'none',cursor:'grab'}}
            onPointerDown={e=>{e.currentTarget.setPointerCapture(e.pointerId);adjustElevation(e)}}
            onPointerMove={e=>{if(e.currentTarget.hasPointerCapture(e.pointerId)) adjustElevation(e)}}>

            <clipPath id="gl-earth-window"><rect width="310" height="207" rx="8" /></clipPath>
            <g clipPath="url(#gl-earth-window)">
              <circle cx={center.x} cy={center.y} r={radius} fill="#f4eddf" stroke="#af9673" />
              <circle cx={center.x} cy={center.y} r={shell} fill="none" stroke="#deedfa" strokeWidth={14} />
              <circle cx={center.x} cy={center.y} r={shell} fill="none" stroke="var(--gl-blue)" strokeDasharray="4 3" />
              <path d="M 74 113 V 154 H 298" fill="none" stroke="#6a7b8d" strokeDasharray="3 3" />
              <line x1={rx.x} y1={rx.y} x2={sat.x} y2={sat.y} stroke="var(--gl-warm)" strokeWidth={2.4} />
              <circle cx={rx.x} cy={rx.y} r="4" fill="currentColor" />
              <circle cx={ipp.x} cy={ipp.y} r="5" fill="var(--gl-warm)" stroke="white" strokeWidth={1.5} />
              <g transform={'translate(' + sat.x + ',' + sat.y + ') rotate(' + (90 - elevDeg) + ')'} fill="var(--gl-blue)">
                <rect x="-16" y="-4" width="32" height="8" rx="2" />
                <rect x="-5" y="-7" width="10" height="14" rx="1" stroke="#fff" />
              </g>
            </g>
            <text x={sat.x} y={sat.y - 21} textAnchor="middle" fill="var(--gl-blue)">{elevDeg}°</text>
            <text x={ipp.x - 10} y={ipp.y - 9} fill="var(--gl-warm)" textAnchor="end">穿刺点</text>
            <text x="74" y="178" textAnchor="middle" fill="currentColor">接收机</text>
            <text x="288" y="201" textAnchor="end" fill="var(--gl-blue)">350 km 薄壳</text>
          </svg>
          <div className="gl-outcome">
            {activeVtec.toFixed(2)} × {evalRes.mappingFactor.toFixed(3)} ≈ <strong>{evalRes.stecTecu.toFixed(2)} TECU</strong><br />
            拖动卫星改变仰角。仰角越低，射线越斜。图中放大了薄壳高度，计算采用球面映射。
          </div>
        </div>

        <div className="gl-station">
          <strong>相对于几何距离的偏差</strong>
          <svg viewBox="0 0 328 224" role="img" aria-label="载波相位超前和码伪距延迟，以及双频组合的结果">
            <path d="M26 26 H302 M164 25 V204" stroke="#74869a" strokeDasharray="3 3" />
            <text x={26} y={17} fill="currentColor">−{span} m</text>
            <text x={164} y={17} textAnchor="middle" fill="currentColor">零偏差</text>
            <text x={302} y={17} textAnchor="end" fill="currentColor">+{span} m</text>
            {[f1, f2].map((f, i) => {
              const y = 60 + 60 * i;
              return <g key={i}>
                <text x={8} y={y-12} fill="var(--c-phase)">相位 {signed(f.phaseAdvanceM)}</text>
                <text x={320} y={y-12} textAnchor="end" fill="var(--gl-warm)">{i ? second : f1Short} 码 {signed(f.codeDelayM)}</text>
                <line x1={164} y1={y} x2={x(f.phaseAdvanceM)} y2={y} stroke="var(--c-phase)" strokeWidth={5} strokeLinecap="round" />
                <line x1={164} y1={y} x2={x(f.codeDelayM)} y2={y} stroke="var(--gl-warm)" strokeWidth={5} strokeLinecap="round" />
                {showNoise && samples.map(s => <circle key={s.idx} cx={x(i ? s.err2M : s.err1M)}
                  cy={y+13+(s.idx % 5-2)*3} r={sample === s.idx ? 4 : 2}
                  fill={sample === s.idx ? 'var(--gl-warm)' : 'currentColor'} opacity={sample === s.idx ? 1 : 0.55} />)}
              </g>;
            })}
            <text x={8} y={164} fill="var(--gl-blue)">{applyIf ? '双频组合' : f1Short + ' 单频'}</text>
            <text x={320} y={164} textAnchor="end" fill="var(--gl-blue)">{signed(output)}</text>
            <path d="M26 181 H302" stroke="#c1d3e4" />
            {showNoise && samples.map(s => <circle key={s.idx} cx={x(applyIf ? s.errIfM : s.err1M)} cy={181 + (s.idx%5-2)*4}
              r={2.4} fill="var(--gl-blue)" opacity={0.5} />)}
            <circle className="gl-cursor" cx={x(output)} cy={181} r={5.5} stroke="white" strokeWidth={1.5} fill="var(--gl-blue)" />
            <text x={164} y={217} textAnchor="middle" fill="currentColor">← 偏短　　单星伪距　　偏长 →</text>
          </svg>
          {showNoise && <label>第 {sample+1} / {samples.length} 次测量 · 拖动查看同一组样本
            <input type="range" min={0} max={samples.length-1} value={sample} onChange={e => setSample(Number(e.target.value))} />
          </label>}
          <div className="gl-outcome">
            {f1Short} 码迟到 <b>{f1.codeDelayNs.toFixed(2)} ns</b>，载波相位超前 {f1.phaseCycles.toFixed(1)} 周。
            不计噪声，码与相位的电离层项相差 {f1.codePhaseDivergenceM.toFixed(2)} m。
            {showNoise && '横条表示理论偏差，散点表示有噪声的码测量，大点是选中的一次。'}
          </div>
        </div>

        <div className="gl-station">
          <strong>{applyIf ? '为何恰好抵消？' : '单频偏差能消掉吗？'}</strong>
          <div className="gl-pair"><span>一阶系统偏差</span><strong className="gl-symbol">{signed(applyIf ? 0 : f1.codeDelayM)}</strong></div>
          <div className="gl-pair"><span>理论噪声 σ</span><strong>{currentSigma.toFixed(2)} m</strong></div>
          <div className="gl-outcome">
            {applyIf ? <>
              ρ_IF = {combo.a1.toFixed(3)} ρ₁ − {Math.abs(combo.a2).toFixed(3)} ρ₂<br />
              {showNoise ? '本次偏差' : '一阶偏差'} ≈ {weighted1.toFixed(2)} {weighted2 < 0 ? '−' : '+'} {Math.abs(weighted2).toFixed(2)} = <b>{output.toFixed(2)} m</b>。
              权重之和为 1，几何距离被保留。
            </> : <>两路码都迟到了，{second} 比 {f1Short} 多出 {evalRes.codeDiffM.toFixed(3)} m。启用组合，试试能否用这段差值改正 {f1Short}。</>}
          </div>
          <div className="gl-pair"><span>双频噪声放大</span><strong>×{combo.noiseAmp.toFixed(2)}</strong></div>
          <div className="gl-pair"><span>组合前 → 后</span><strong>{sigmaCodeM.toFixed(2)} → {sigmaIfM.toFixed(2)} m</strong></div>
          <div>两路独立等噪声时，未经改正的单频均方根误差 {expectedRms.toFixed(2)} m。此时{sigmaIfM < expectedRms ? '组合更准' : '单频不比组合差'}。只比较一阶项与码噪声，未计高阶项和硬件偏差。</div>
          <details className="gl-weights" data-no-math="true">
            <summary className="gl-symbol">试调两路权重，让一阶偏差归零</summary>
            <p>两路权重之和固定为 1，几何距离才不会被缩放。先去掉噪声，比较系统偏差。</p>
            <label>{f1Short} × {weight.toFixed(3)}　{second} × {(1-weight).toFixed(3)}
              <input type="range" min={0} max={3} step={.001} style={{width:'100%'}} value={weight}
                aria-label="第一路测距权重" onChange={e=>setWeight(+e.target.value)}/>
            </label>
            <div role="status">组合偏差 <b>{Math.abs(trialBias)<.0001?'0.00 m':signed(trialBias)}</b>　噪声放大系数 {Math.hypot(weight,1-weight).toFixed(2)}</div>
            <div className="gl-actions">
              <button type="button" className="ibtn sm" onClick={()=>setWeight(.5)}>直接平均</button>
              <button type="button" className="ibtn sm" onClick={()=>setWeight(combo.a1)}>代入理论权重</button>
            </div>
            <div>若再计入两路独立、等强的码噪声，当前权重下的噪声标准差为 <b>{(sigmaCodeM * Math.hypot(weight,1-weight)).toFixed(2)} m</b>。</div>
              <p>{!activeVtec?'没有电子，任一组合的电离层项都为零。':Math.abs(weight-combo.a1)<.002?'两路偏差相抵了。保留这个权重，改变仰角再检验。':weight<=1?'两个正偏差做加权平均，能落到零吗？试让第二路权重变负。':'先找到偏差变号的位置，再用方向键微调。'}</p>
          </details>
          <details>
            <summary className="gl-symbol">从{showNoise ? '本次测量' : '两路码差'}反演 TEC</summary>
            <div>{f1Short} {f1Mhz} MHz · {f2Label}</div>
            <div>({(code2-code1).toFixed(3)} m) × {combo.tecuPerMeterDiff.toFixed(2)} TECU/m ≈ {measuredStec.toFixed(2)} TECU</div>
            <div>除以映射系数得到 VTEC ≈ {(measuredStec/evalRes.mappingFactor).toFixed(2)} TECU。</div>
            {showNoise && <div>噪声也被反演。出现负估值说明码差受噪声影响，实际电子含量不能为负。</div>}
          </details>
        </div>
      </div>
    </div>
      </MathProse>
  );
});
