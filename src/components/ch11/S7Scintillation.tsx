import { memo, useEffect, useMemo, useRef, useState } from 'react';
import { RotateCcw } from 'lucide-react';
import { gnssSingleFreq, simulatePhaseScreen } from '../../kernel/propIono/index.ts';
import { MathProse } from '../RichText.tsx';

import { screenThreshold } from './groundLink.ts';
import './groundLink.css';

interface S7Props {
  globalVtecTecu: number;
  followRevision?: number;
}

export const S7Scintillation = memo(function S7Scintillation({ globalVtecTecu = 50, followRevision }: S7Props) {
  const [smooth, setSmooth] = useState(true);
  const [probe, setProbe] = useState(256);
  const [lockedTec, setLockedTec] = useState<number | null>(null);
  useEffect(() => { setLockedTec(null); }, [followRevision]);
  const activeTec = lockedTec ?? globalVtecTecu;
  const [freqMhz, setFreqMhz] = useState(1575.42);
  const [sigmaPhiRefRad, setSigmaPhiRefRad] = useState(0.8);
  const [outerScaleM, setOuterScaleM] = useState(1500);
  const [driftSpeedMps, setDriftSpeedMps] = useState(100);
  const [seed, setSeed] = useState(1107);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const imgDataRef = useRef<ImageData | null>(null);

  const meanDelay = gnssSingleFreq(freqMhz, activeTec);
  const sigma = smooth ? 0 : sigmaPhiRefRad;
  const sim = useMemo(
    () =>
      simulatePhaseScreen({
        freqMhz,
        refFreqMhz: 1575.42,
        sigmaPhiRefRad: sigma,
        outerScaleM,
        screenHeightKm: 350,
        driftSpeedMps,
        seed,
        nPts: 512,
        domainWidthM: 6000,
        nDepthSlices: 28,
      }),
    [freqMhz, sigma, outerScaleM, driftSpeedMps, seed],
  );

  // Render 2D Fresnel diffraction wavefield on canvas
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const rows = sim.wavefield.length;
    const cols = sim.wavefield[0]?.length ?? 128;
    const w = canvas.width;
    const h = canvas.height;
    let img = imgDataRef.current;
    if (!img || img.width !== w || img.height !== h) {
      img = ctx.createImageData(w, h);
      imgDataRef.current = img;
    }
    const data = img.data;

    for (let y = 0; y < h; y++) {
      const r = Math.min(rows - 1, Math.floor((y / h) * rows));
      const row = sim.wavefield[r];
      for (let x = 0; x < w; x++) {
        const c = Math.min(cols - 1, Math.floor((x / w) * cols));
        // Fixed intensity scale: blue below the mean, ivory at I=1, ochre above it.
        const intensity = row[c];
        const ratio = Math.min(1, intensity < 1 ? 1 - intensity : (intensity - 1) / 1.6);
        const idx = (y * w + x) * 4;
        data[idx] = 255 - ratio * (intensity < 1 ? 157 : 35);
        data[idx + 1] = 252 - ratio * (intensity < 1 ? 92 : 119);
        data[idx + 2] = 243 - ratio * (intensity < 1 ? 39 : 192);
        data[idx + 3] = 255;
      }
    }
    ctx.putImageData(img, 0, 0);
  }, [sim]);

  const phaseScale = Math.max(3, Math.ceil(Math.max(...sim.phaseRad.map((p) => Math.abs(p)))));
  const phasePath = useMemo(() => {
    const maxP = phaseScale;
    const pts: string[] = [];
    for (let i = 0; i < sim.phaseRad.length; i++) {
      const x = (i / (sim.phaseRad.length - 1)) * 520;
      const y = 32 - (sim.phaseRad[i] / maxP) * 26;
      pts.push(`${x.toFixed(1)},${y.toFixed(1)}`);
    }
    return `M${pts.join(' L')}`;
  }, [sim.phaseRad, phaseScale]);

  const intensityPath = useMemo(() => {
    const pts: string[] = [];
    for (let i = 0; i < sim.groundIntensity.length; i++) {
      const x = 36 + (i / (sim.groundIntensity.length - 1)) * 476;
      const y = 122 - (Math.min(2.8, sim.groundIntensity[i]) / 2.8) * 102;
      pts.push(`${x.toFixed(1)},${y.toFixed(1)}`);
    }
    return `M${pts.join(' L')}`;
  }, [sim.groundIntensity]);

  const probeRatio = probe / (sim.groundIntensity.length - 1);
  const weakest = sim.groundIntensity.indexOf(Math.min(...sim.groundIntensity));
  const probeIntensity = sim.groundIntensity[probe];
  const counts = useMemo(() => screenThreshold(sim.groundIntensity, sim.meanIntensity), [sim]);
  const moveProbe = (e: React.PointerEvent<SVGSVGElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const x = (e.clientX - rect.left) / rect.width * 520;
    setProbe(Math.round(Math.max(0, Math.min(1, (x - 36) / 476)) * (sim.groundIntensity.length - 1)));
  };
  return (
    <MathProse>
    <div className="sbx ground-link" id="sandbox-S7">
      <div className="sbx-h">
        <span className="tag-badge">S7 · 电离层闪烁相位屏与菲涅耳衍射（FFT 角谱法）</span>
        <span className="tag-badge">随机屏 {seed}</span>
        <span style={{ flex: 1 }} />
        <button type="button" className="ibtn sm ghost" onClick={() => {
          setSeed(1107); setSmooth(true); setFreqMhz(1575.42); setSigmaPhiRefRad(0.8);
          setOuterScaleM(1500); setDriftSpeedMps(100); setProbe(256); setLockedTec(null);
        }}>复位</button>
        <button type="button" className="ibtn sm ghost" disabled={smooth} onClick={() => setSeed((s) => s + 31)}>
          <RotateCcw size={12} /> 换一组随机屏
        </button>
      </div>

      <div className="gl-guide">
        <span>天顶路径的平均 VTEC 为 <b>{activeTec.toFixed(2)} TECU</b>，对应一阶码延迟 <b>{meanDelay.codeDelayM.toFixed(2)} m</b>。只改变相位起伏，观察地面亮暗。</span>
        <button className="ibtn sm" type="button" onClick={() => setLockedTec(lockedTec == null ? globalVtecTecu : null)}>
          {lockedTec == null ? '锁定当前均值' : '跟随共享剖面'}
        </button>
        <div className="seg">
          <button type="button" aria-pressed={smooth} onClick={() => setSmooth(true)}>平滑</button>
          <button type="button" aria-pressed={!smooth} onClick={() => {
            if (sigmaPhiRefRad === 0) setSigmaPhiRefRad(0.8);
            setSmooth(false);
          }}>加入起伏</button>
        </div>
        <div className="seg" role="group" aria-label="只改变漂移速度">
          {[100,200].map(v => <button key={v} type="button" aria-pressed={driftSpeedMps === v}
            onClick={() => setDriftSpeedMps(v)}>{v} m/s</button>)}
        </div>
      </div>
      {/* Controls */}
      <div style={{ padding: '10px 14px', borderBottom: '1px solid var(--c-rule)', display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(175px, 1fr))', gap: 10 }}>
        <label className="sl" data-tok="phase">
          <span className="lb">
            <span>载波频率 f</span>
            <b className="num">{freqMhz.toFixed(2)} MHz</b>
          </span>
          <input type="range" min={150} max={2500} step={25} value={freqMhz} onChange={(e) => setFreqMhz(parseFloat(e.target.value))} />
        </label>
        <label className="sl" data-tok="warn">
          <span className="lb">
            <span>L1 基准相位起伏 σ_φ</span>
            <b className="num">{sigma.toFixed(2)} rad（当前 {sim.sigmaPhiRad.toFixed(2)}）</b>
          </span>
          <input type="range" min={0} max={2.5} step={0.1} value={sigma} onChange={(e) => { setSmooth(Number(e.target.value) === 0); setSigmaPhiRefRad(Number(e.target.value)); }} />
        </label>
        <label className="sl">
          <span className="lb">
            <span>不规则体外尺度 L₀</span>
            <b className="num">{outerScaleM} m</b>
          </span>
          <input type="range" min={400} max={3000} step={100} value={outerScaleM} onChange={(e) => setOuterScaleM(parseInt(e.target.value, 10))} />
        </label>
        <label className="sl">
          <span className="lb">
            <span>电离层漂移速度 v</span>
            <b className="num">{driftSpeedMps} m/s</b>
          </span>
          <input type="range" min={50} max={200} step={10} value={driftSpeedMps} onChange={(e) => setDriftSpeedMps(parseInt(e.target.value, 10))} />
        </label>
      </div>

      <div className="ch11-s7-grid" style={{ padding: 14 }}>
        {/* Left: Phase screen + 2D Fresnel Wavefield + Ground I(t) */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          <div style={{ fontSize: 11.5, color: 'var(--c-ink2)', display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap' }}>
            <span>350 km 相位屏（±{phaseScale} rad）→ 下行衍射强度</span>
            <span className="num">菲涅耳尺度 r_F = √(λz) = {sim.fresnelScaleM.toFixed(0)} m</span>
          </div>
          <svg viewBox="0 0 520 64" preserveAspectRatio="none" style={{ width: '91.54%', marginLeft: '6.92%', height: 52, background: 'var(--c-sunk)', borderRadius: 6, border: '1px solid var(--c-rule)' }}>
            <line x1={0} y1={32} x2={520} y2={32} stroke="var(--c-rule2)" strokeDasharray="3 3" />
            <line x1={520*probeRatio} x2={520*probeRatio} y1={0} y2={64} stroke="currentColor" strokeDasharray="3 3" />
            <path d={phasePath} fill="none" stroke="var(--c-phase)" strokeWidth={1.6} />
          </svg>
          <div style={{position:'relative',width:'91.54%',marginLeft:'6.92%'}}>
          <canvas role="img" aria-label="波由上往下传播，蓝色比平均暗，橙色比平均亮"
            ref={canvasRef}
            width={520}
            height={116}
            style={{ width: '100%', height: 116, borderRadius: 6, border: '1px solid var(--c-rule)', display: 'block' }}
          />
          <span style={{position:'absolute',top:0,bottom:0,left:(100 * probeRatio)+'%',borderLeft:'1px dashed #214267'}} />
          </div>
          <div className="gl-actions">
            <span>下行 ↓</span>
            <span style={{background:'linear-gradient(90deg,#62a0cc,#fffcf3 38.5%,#dc8533)',width:78,height:12}} />
            蓝 0 · 米白 1 · 橙 ≥ 2.6
          </div>
          <svg viewBox="0 0 520 142" className="gl-probe" aria-label="地面接收强度时间曲线，拖动取样" role="img"
            onPointerDown={e => { e.currentTarget.setPointerCapture(e.pointerId); moveProbe(e); }}
            onPointerMove={e => { if (e.currentTarget.hasPointerCapture(e.pointerId)) moveProbe(e); }} style={{ width: '100%', height: 'auto', background: 'var(--c-sunk)', borderRadius: 6, border: '1px solid var(--c-rule)' }}>
            <line x1={36} y1={122} x2={512} y2={122} stroke="var(--c-ink3)" />
            <line x1={36} y1={18} x2={36} y2={122} stroke="var(--c-ink3)" />
            <line x1={36} y1={122 - (1 / 2.8) * 102} x2={512} y2={122 - (1 / 2.8) * 102} stroke="var(--c-rule2)" strokeDasharray="4 3" />
            <path d={intensityPath} fill="none" stroke="var(--c-beam)" strokeWidth={1.7} />
            <line x1={36+476*probeRatio} x2={36+476*probeRatio} y1={18} y2={122} stroke="var(--gl-warm)" strokeDasharray="3 3" />
            <circle cx={36+476*probeRatio} cy={122-Math.min(2.8,probeIntensity)/2.8*102} r={5} fill="var(--gl-warm)" />
            <text x={32} y={24} textAnchor="end" fontSize={9.5} fill="var(--c-ink3)" fontFamily="var(--f-mono)">2.8</text>
            <text x={32} y={122 - (1 / 2.8) * 102 + 3} textAnchor="end" fontSize={9.5} fill="var(--c-ink3)" fontFamily="var(--f-mono)">1.0</text>
            <text x={274} y={137} textAnchor="middle" fontSize={9.5} fill="var(--c-ink3)" fontFamily="var(--f-mono)">
              地面接收强度 I(t) · 总时长 {(6000 / driftSpeedMps).toFixed(0)} s
            </text>
          </svg>
          <label className="gl-probe-time">取样 {sim.tSec[probe].toFixed(2)} s
            <input type="range" min={0} max={sim.groundIntensity.length-1} value={probe} onChange={e => setProbe(Number(e.target.value))} />
            <b>强度 {probeIntensity.toFixed(3)}</b>
          </label>
          <div className="gl-actions">
            <button type="button" className="ibtn sm" disabled={smooth} onClick={() => setProbe(weakest)}>找到最暗处</button>
            <span>已漂过 {(sim.tSec[probe] * driftSpeedMps / 1000).toFixed(2)} km。曲线高于 2.8 时截顶，读数保留。</span>
          </div>
          <details>
            <summary>固定门限复测</summary>
            门限定在原平均强度的一成（{counts.threshold.toFixed(2)}）。同一段 {sim.groundIntensity.length} 个样本，
            低于门限的有 <b>{counts.original}</b> 个。每个强度都翻倍，低于同一门限的有 <b>{counts.doubled}</b> 个。
            相邻的低值可能属于同一次衰落。
          </details>
        </div>

        {/* Right: S4 Readouts + Intensity Histogram */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
            <div className="readout-box">
              <span className="rl">闪烁指数 S₄</span>
              <strong className="num" style={{ color: sim.s4 > 0.6 ? 'var(--c-warn)' : 'var(--c-beam)', fontSize: 16 }}>
                {sim.s4.toFixed(3)}
              </strong>
            </div>
            <div className="readout-box">
              <span className="rl">1% 深衰落深度</span>
              <strong className="num" style={{ color: sim.fadeDepth1PctDb > 10 ? 'var(--c-warn)' : 'var(--c-ink)' }}>
                {sim.fadeDepth1PctDb.toFixed(1)} dB
              </strong>
            </div>
            <div className="readout-box">
              <span className="rl">特征衰落时间</span>
              <strong className="num">{smooth ? '无起伏' : sim.characteristicTimeS.toFixed(2) + ' s'}</strong>
            </div>
            <div className="readout-box">
              <span className="rl">能量守恒 ⟨I⟩</span>
              <strong className="num">{sim.meanIntensity.toFixed(3)}</strong>
            </div>
          </div>

          <div style={{ background: 'var(--c-sunk)', borderRadius: 8, padding: 8, border: '1px solid var(--c-rule)' }}>
            <div style={{ fontSize: 11.5, fontWeight: 600, color: 'var(--c-ink2)', marginBottom: 4 }}>
              地面强度分布（末格含 I ≥ 3）
            </div>
            <svg viewBox="0 0 240 120" style={{ width: '100%', height: 'auto' }}>
              {sim.histogram.map((b, i) => {
                const maxD = Math.max(0.25, ...sim.histogram.map((x) => x.density));
                const bh = (b.density / maxD) * 86;
                return (
                  <rect
                    key={i}
                    x={16 + i * 11.8}
                    y={100 - bh}
                    width={9.6}
                    height={bh}
                    fill="var(--c-beam)"
                    fillOpacity={0.72}
                    rx={1.5}
                  />
                );
              })}
              <line x1={16} y1={100} x2={228} y2={100} stroke="var(--c-ink3)" />
              <text x={87} y={114} textAnchor="middle" fontSize={9.5} fill="var(--c-ink3)" fontFamily="var(--f-mono)">I = 1.0</text>
              <text x={224} y={114} textAnchor="end" fontSize={9.5} fill="var(--c-ink3)" fontFamily="var(--f-mono)">3.0</text>
            </svg>
          </div>

          <div style={{ fontSize: 12, color: 'var(--c-ink2)', lineHeight: '19px', padding: '8px 10px', background: 'var(--c-sunk)', borderRadius: 6 }}>
            {smooth ? '整片波前延迟相同，地面强度均匀。加入起伏后，先看平均强度，再看最暗处。' :
              '平均延迟相同，波前各处相位却不同，衍射后出现亮暗。把漂移速度加倍，衰落持续时间和 S₄ 哪个会变？'}
            <br />起伏强度独立设定，不能从平均 TEC 推出。强闪烁可能导致失锁，双频组合消不掉这些起伏。

          </div>
        </div>
      </div>
    </div>
      </MathProse>
  );
});
