import { memo, useEffect, useMemo, useRef, useState } from 'react';
import { RotateCcw } from 'lucide-react';
import { simulatePhaseScreen } from '../../kernel/propIono/index.ts';
import { MathProse } from '../RichText.tsx';

export const S7Scintillation = memo(function S7Scintillation() {
  const [freqMhz, setFreqMhz] = useState(1575.42);
  const [sigmaPhiRefRad, setSigmaPhiRefRad] = useState(0.8);
  const [outerScaleM, setOuterScaleM] = useState(1500);
  const [driftSpeedMps, setDriftSpeedMps] = useState(100);
  const [seed, setSeed] = useState(1107);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const imgDataRef = useRef<ImageData | null>(null);

  const sim = useMemo(
    () =>
      simulatePhaseScreen({
        freqMhz,
        refFreqMhz: 1575.42,
        sigmaPhiRefRad,
        outerScaleM,
        screenHeightKm: 350,
        driftSpeedMps,
        seed,
        nPts: 512,
        domainWidthM: 6000,
        nDepthSlices: 28,
      }),
    [freqMhz, sigmaPhiRefRad, outerScaleM, driftSpeedMps, seed],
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
        const val = Math.min(2.6, row[c]) / 2.6; // normalize 0..2.6 -> 0..1
        // Rich scientific blue-cyan-amber intensity colormap
        const idx = (y * w + x) * 4;
        data[idx] = Math.round(14 + 240 * Math.pow(val, 1.35));
        data[idx + 1] = Math.round(28 + 195 * Math.pow(val, 0.95));
        data[idx + 2] = Math.round(62 + 170 * Math.sin(val * Math.PI * 0.85));
        data[idx + 3] = 255;
      }
    }
    ctx.putImageData(img, 0, 0);
  }, [sim]);

  const phasePath = useMemo(() => {
    const maxP = Math.max(0.5, ...sim.phaseRad.map((p) => Math.abs(p)));
    const pts: string[] = [];
    for (let i = 0; i < sim.phaseRad.length; i += 2) {
      const x = (i / (sim.phaseRad.length - 1)) * 520;
      const y = 32 - (sim.phaseRad[i] / maxP) * 26;
      pts.push(`${x.toFixed(1)},${y.toFixed(1)}`);
    }
    return `M${pts.join(' L')}`;
  }, [sim.phaseRad]);

  const intensityPath = useMemo(() => {
    const pts: string[] = [];
    for (let i = 0; i < sim.groundIntensity.length; i += 2) {
      const x = 36 + (i / (sim.groundIntensity.length - 1)) * 476;
      const y = 122 - (Math.min(2.8, sim.groundIntensity[i]) / 2.8) * 102;
      pts.push(`${x.toFixed(1)},${y.toFixed(1)}`);
    }
    return `M${pts.join(' L')}`;
  }, [sim.groundIntensity]);

  return (
    <MathProse>
    <div className="sbx" id="sandbox-S7">
      <div className="sbx-h">
        <span className="tag-badge">S7 · 电离层闪烁相位屏与菲涅耳衍射（FFT 角谱法）</span>
        <span className="tag-badge">P1 拓展</span>
        <span style={{ flex: 1 }} />
        <button type="button" className="ibtn sm ghost" onClick={() => setSeed((s) => s + 31)}>
          <RotateCcw size={12} /> 换一组随机屏
        </button>
      </div>

      {/* Controls */}
      <div style={{ padding: '10px 14px', borderBottom: '1px solid var(--c-rule)', display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(175px, 1fr))', gap: 10 }}>
        <label className="sl" data-tok="phase">
          <span className="lb">
            <span>载波频率 f</span>
            <b className="num">{freqMhz.toFixed(0)} MHz</b>
          </span>
          <input type="range" min={150} max={2500} step={25} value={freqMhz} onChange={(e) => setFreqMhz(parseFloat(e.target.value))} />
        </label>
        <label className="sl" data-tok="warn">
          <span className="lb">
            <span>L1 基准相位起伏 σ_φ</span>
            <b className="num">{sigmaPhiRefRad.toFixed(2)} rad（当前 {sim.sigmaPhiRad.toFixed(2)}）</b>
          </span>
          <input type="range" min={0} max={2.5} step={0.1} value={sigmaPhiRefRad} onChange={(e) => setSigmaPhiRefRad(parseFloat(e.target.value))} />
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
          <div style={{ fontSize: 11.5, color: 'var(--c-ink2)', display: 'flex', justifyContent: 'space-between' }}>
            <span>350 km 相位屏 φ(x) → 下行菲涅耳衍射场强 I(x, z)</span>
            <span className="num">菲涅耳尺度 r_F = √(λz) = {sim.fresnelScaleM.toFixed(0)} m</span>
          </div>
          <svg viewBox="0 0 520 64" style={{ width: '100%', height: 52, background: 'var(--c-sunk)', borderRadius: 6, border: '1px solid var(--c-rule)' }}>
            <line x1={0} y1={32} x2={520} y2={32} stroke="var(--c-rule2)" strokeDasharray="3 3" />
            <path d={phasePath} fill="none" stroke="var(--c-phase)" strokeWidth={1.6} />
          </svg>
          <canvas
            ref={canvasRef}
            width={520}
            height={116}
            style={{ width: '100%', height: 116, borderRadius: 6, border: '1px solid var(--c-rule)', display: 'block' }}
          />
          <svg viewBox="0 0 520 142" style={{ width: '100%', height: 'auto', background: 'var(--c-sunk)', borderRadius: 6, border: '1px solid var(--c-rule)' }}>
            <line x1={36} y1={122} x2={512} y2={122} stroke="var(--c-ink3)" />
            <line x1={36} y1={18} x2={36} y2={122} stroke="var(--c-ink3)" />
            <line x1={36} y1={122 - (1 / 2.8) * 102} x2={512} y2={122 - (1 / 2.8) * 102} stroke="var(--c-rule2)" strokeDasharray="4 3" />
            <path d={intensityPath} fill="none" stroke="var(--c-beam)" strokeWidth={1.7} />
            <text x={32} y={24} textAnchor="end" fontSize={9.5} fill="var(--c-ink3)" fontFamily="var(--f-mono)">2.8</text>
            <text x={32} y={122 - (1 / 2.8) * 102 + 3} textAnchor="end" fontSize={9.5} fill="var(--c-ink3)" fontFamily="var(--f-mono)">1.0</text>
            <text x={274} y={137} textAnchor="middle" fontSize={9.5} fill="var(--c-ink3)" fontFamily="var(--f-mono)">
              地面接收强度 I(t) · 总时长 {(6000 / driftSpeedMps).toFixed(0)} s
            </text>
          </svg>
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
              <strong className="num">{sim.characteristicTimeS.toFixed(2)} s</strong>
            </div>
            <div className="readout-box">
              <span className="rl">能量守恒 ⟨I⟩</span>
              <strong className="num">{sim.meanIntensity.toFixed(3)}</strong>
            </div>
          </div>

          <div style={{ background: 'var(--c-sunk)', borderRadius: 8, padding: 8, border: '1px solid var(--c-rule)' }}>
            <div style={{ fontSize: 11.5, fontWeight: 600, color: 'var(--c-ink2)', marginBottom: 4 }}>
              地面强度分布直方图（I = 0..3）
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
            <strong>要点：</strong>赤道两侧（日落后）与极区最剧烈；随频率升高而减弱（幅度闪烁大致按 f^{'{−1.5}'}）；强闪烁导致接收机失锁，<strong>双频无电离层组合无法消除</strong>。
          </div>
        </div>
      </div>
    </div>
      </MathProse>
  );
});
