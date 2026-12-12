import { useEffect, useMemo, useRef, useState } from 'react';
import { Play, Pause, RefreshCw } from 'lucide-react';
import {
  type AoaMode,
  avgFadeDurationS,
  clarkeAutocorr,
  coherenceTimeS,
  generateSosSeries,
  halfWaveTravelTimeS,
  jakesSpectrum,
  levelCrossingRate,
  maxDopplerHz,
  sampleAutocorr,
  sampleLcrAfd,
  slowOrFast,
  spatialCorrDistanceM,
  welchDopplerSpectrum,
} from '../../kernel/channel/doppler';
import { useElementVisible, usePrefersReducedMotion } from '../../hooks/useElementVisible.ts';
import { MathProse } from '../RichText.tsx';

interface S4DopplerOscilloscopeProps {
  onDopplerChange?: (fmHz: number, vKmh: number, freqGhz: number) => void;
}

const FREQ_OPTIONS = [0.9, 2.1, 3.5, 28];
const SLOT_OPTIONS = [
  { label: '0.125 ms (5G 毫米波)', s: 0.125e-3 },
  { label: '0.5 ms (5G 中频)', s: 0.5e-3 },
  { label: '1.0 ms (4G LTE)', s: 1e-3 },
  { label: '20 ms (语音帧)', s: 20e-3 },
];

export function S4DopplerOscilloscope({ onDopplerChange }: S4DopplerOscilloscopeProps) {
  const [vKmh, setVKmh] = useState(60);
  const [freqGhz, setFreqGhz] = useState(3.5);
  const [kMode, setKMode] = useState<'rayleigh' | 'rician'>('rayleigh');
  const [kDb, setKDb] = useState(6);
  const [aoaMode, setAoaMode] = useState<AoaMode>('uniform');
  const [thrDb, setThrDb] = useState(-10);
  const [slotS, setSlotS] = useState(0.5e-3);
  const [seed, setSeed] = useState(42);
  const [playing, setPlaying] = useState(false);
  const [scrollPhase, setScrollPhase] = useState(0);

  const rafRef = useRef<number | null>(null);
  const lastTsRef = useRef<number | null>(null);

  const freqHz = freqGhz * 1e9;
  const fmHz = maxDopplerHz(vKmh, freqHz);
  const tcGeomS = coherenceTimeS(fmHz, 'geom');
  const tcCorr05S = coherenceTimeS(fmHz, 'corr05');
  const halfWaveS = halfWaveTravelTimeS(vKmh, freqHz);
  const corrDistM = spatialCorrDistanceM(freqHz);
  const regime = slowOrFast(slotS, tcGeomS);

  useEffect(() => {
    onDopplerChange?.(fmHz, vKmh, freqGhz);
  }, [fmHz, vKmh, freqGhz, onDopplerChange]);

  const rootRef = useRef<HTMLDivElement | null>(null);
  const isVisible = useElementVisible(rootRef);
  const reducedMotion = usePrefersReducedMotion();

  // Animation loop for oscilloscope scrolling (pauses offscreen or under prefers-reduced-motion)
  useEffect(() => {
    if (!playing || !isVisible || reducedMotion) {
      if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
      lastTsRef.current = null;
      return;
    }
    const tick = (ts: number) => {
      if (lastTsRef.current === null) lastTsRef.current = ts;
      const dt = Math.min(0.05, (ts - lastTsRef.current) / 1000);
      lastTsRef.current = ts;
      setScrollPhase((p) => (p + dt * 0.25) % 1);
      rafRef.current = requestAnimationFrame(tick);
    };
    rafRef.current = requestAnimationFrame(tick);
    return () => {
      if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
    };
  }, [playing, isVisible, reducedMotion]);

  // Choose an informative observation window covering ~40 cycles of 1/fm (at least 50 ms, at most 10 s)
  const sim = useMemo(() => {
    const effFm = Math.max(0.5, fmHz);
    const totalDurationS = Math.min(12, Math.max(0.04, 48 / effFm));
    const nSamples = 4096;
    const series = generateSosSeries({
      seed,
      nSin: 40,
      fmHz: effFm,
      durationS: totalDurationS,
      nSamples,
      kDb: kMode === 'rician' ? kDb : -Infinity,
      aoaMode,
      sectorCenterDeg: 35,
      sectorWidthDeg: 60,
    });

    const rhoLin = Math.pow(10, thrDb / 20);
    const lcrSample = sampleLcrAfd(series.env, series.dtS, rhoLin, series.rmsEnv);
    const lcrTheory = levelCrossingRate(effFm, rhoLin);
    const afdTheory = avgFadeDurationS(effFm, rhoLin);

    const maxLag = Math.min(260, Math.round(2.4 / (effFm * series.dtS)));
    const acf = sampleAutocorr(series.hRe, series.hIm, series.dtS, Math.max(24, maxLag));
    const psd = welchDopplerSpectrum(series.hRe, series.hIm, series.fsHz, 512);

    return { series, lcrSample, lcrTheory, afdTheory, acf, psd, totalDurationS, effFm, nSamples };
  }, [fmHz, kMode, kDb, aoaMode, thrDb, seed]);

  // Visible oscilloscope window: 12% of total simulated trace, scrolled by scrollPhase
  const winCount = 512;
  const startIdx = Math.floor(scrollPhase * (sim.nSamples - winCount));
  const winDurationS = winCount * sim.series.dtS;

  // Build SVG path for oscilloscope trace + deep fade polygons
  const oscW = 680;
  const oscH = 195;
  const padL = 44;
  const padR = 16;
  const padT = 16;
  const padB = 28;
  const plotW = oscW - padL - padR;
  const plotH = oscH - padT - padB;
  const dbMin = -35;
  const dbMax = 10;
  const mapX = (i: number) => padL + (i / (winCount - 1)) * plotW;
  const mapY = (db: number) => padT + ((dbMax - Math.max(dbMin, Math.min(dbMax, db))) / (dbMax - dbMin)) * plotH;
  const thrY = mapY(thrDb);

  const tracePath = useMemo(() => {
    const pts: string[] = [];
    for (let i = 0; i < winCount; i++) {
      const db = sim.series.powerDb[startIdx + i];
      pts.push(`${i === 0 ? 'M' : 'L'}${mapX(i).toFixed(1)},${mapY(db).toFixed(1)}`);
    }
    return pts.join(' ');
  }, [sim, startIdx]);

  const fadePolys = useMemo(() => {
    const polys: string[] = [];
    let active: string[] = [];
    for (let i = 0; i < winCount; i++) {
      const db = sim.series.powerDb[startIdx + i];
      const x = mapX(i);
      if (db < thrDb) {
        if (active.length === 0) active.push(`${x.toFixed(1)},${thrY.toFixed(1)}`);
        active.push(`${x.toFixed(1)},${mapY(db).toFixed(1)}`);
      } else if (active.length > 0) {
        active.push(`${x.toFixed(1)},${thrY.toFixed(1)}`);
        polys.push(active.join(' '));
        active = [];
      }
    }
    if (active.length > 1) {
      active.push(`${mapX(winCount - 1).toFixed(1)},${thrY.toFixed(1)}`);
      polys.push(active.join(' '));
    }
    return polys;
  }, [sim, startIdx, thrDb, thrY]);

  // Slot overlay bracket width in pixels
  const slotWidthPx = Math.max(3, Math.min(plotW * 0.9, (slotS / winDurationS) * plotW));

  // Build Doppler PSD SVG paths (range [-1.4*fm, +1.4*fm])
  const psdW = 330;
  const psdH = 165;
  const subL = 38;
  const subR = 12;
  const subT = 14;
  const subB = 26;
  const subW = psdW - subL - subR;
  const subH = psdH - subT - subB;
  const fMaxPlot = sim.effFm * 1.35;

  const { psdSamplePath, psdTheoryPath, psdMaxVal } = useMemo(() => {
    const inRange: Array<{ f: number; p: number }> = [];
    for (let i = 0; i < sim.psd.freqHz.length; i++) {
      const f = sim.psd.freqHz[i];
      if (Math.abs(f) <= fMaxPlot) inRange.push({ f, p: sim.psd.psd[i] });
    }
    const maxTheoryRef = jakesSpectrum(sim.effFm * 0.94, sim.effFm);
    const maxSample = Math.max(1e-9, ...inRange.map((d) => d.p));
    const yCap = Math.max(maxTheoryRef * 1.15, maxSample * 1.08);

    const px = (f: number) => subL + ((f + fMaxPlot) / (2 * fMaxPlot)) * subW;
    const py = (v: number) => subT + (1 - Math.min(1, v / yCap)) * subH;

    const sPath = inRange
      .map((d, idx) => `${idx === 0 ? 'M' : 'L'}${px(d.f).toFixed(1)},${py(d.p).toFixed(1)}`)
      .join(' ');

    const tPts: string[] = [];
    const nT = 120;
    for (let i = 0; i <= nT; i++) {
      const f = -sim.effFm * 0.985 + (2 * sim.effFm * 0.985 * i) / nT;
      const val = jakesSpectrum(f, sim.effFm);
      tPts.push(`${i === 0 ? 'M' : 'L'}${px(f).toFixed(1)},${py(val).toFixed(1)}`);
    }
    return { psdSamplePath: sPath, psdTheoryPath: tPts.join(' '), psdMaxVal: yCap };
  }, [sim, fMaxPlot, subW, subH]);

  // Build Autocorrelation SVG paths
  const { acfSamplePath, acfTheoryPath, acfMaxT } = useMemo(() => {
    const maxT = Math.max(1e-6, sim.acf.lagsS[sim.acf.lagsS.length - 1]);
    const ax = (t: number) => subL + (t / maxT) * subW;
    const ay = (r: number) => subT + ((1.05 - Math.max(-0.55, Math.min(1.05, r))) / 1.6) * subH;

    const sPath = sim.acf.lagsS
      .map((t, idx) => `${idx === 0 ? 'M' : 'L'}${ax(t).toFixed(1)},${ay(sim.acf.corrRe[idx]).toFixed(1)}`)
      .join(' ');
    const tPath = sim.acf.lagsS
      .map((t, idx) => `${idx === 0 ? 'M' : 'L'}${ax(t).toFixed(1)},${ay(clarkeAutocorr(t, sim.effFm)).toFixed(1)}`)
      .join(' ');
    return { acfSamplePath: sPath, acfTheoryPath: tPath, acfMaxT: maxT };
  }, [sim, subW, subH]);

  const fmtTime = (s: number) => {
    if (!Number.isFinite(s)) return '∞';
    if (s >= 1) return `${s.toFixed(2)} s`;
    if (s >= 1e-3) return `${(s * 1e3).toFixed(2)} ms`;
    return `${(s * 1e6).toFixed(1)} μs`;
  };

  const tcLineX = subL + Math.min(1, tcGeomS / acfMaxT) * subW;
  const zeroY = subT + (1.05 / 1.6) * subH;
  const halfY = subT + (0.55 / 1.6) * subH;

  return (
    <MathProse>
    <div ref={rootRef} className="sandbox-card" id="sandbox-S4">
      <div className="sandbox-head">
        <div>
          <span className="sandbox-kicker">交互仿真实验 S4 · 多普勒与时变衰落示波器</span>
          <h4 className="sandbox-title">同源 Sum-of-Sinusoids 过程的时域衰落、U 形多普勒谱与自相关</h4>
        </div>
        <div className="sandbox-actions">
          <button
            type="button"
            className={`btn btn-sm ${playing ? 'btn-primary' : ''}`}
            onClick={() => setPlaying((p) => !p)}
          >
            {playing ? <Pause size={13} /> : <Play size={13} />} {playing ? '暂停卷动' : '实时卷动'}
          </button>
          <button type="button" className="btn btn-sm" onClick={() => setSeed((s) => s + 1)}>
            <RefreshCw size={13} /> 换一组 (#{seed})
          </button>
        </div>
      </div>

      {/* Controls row */}
      <div className="ch12-s4-grid" style={{ gap: 14, marginBottom: 14 }}>
        <div className="card" style={{ padding: '12px 14px', display: 'flex', flexDirection: 'column', gap: 10 }}>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
            <label className="ctrl-label">
              <span>移动速度 v = <strong>{vKmh} km/h</strong></span>
              <input
                type="range"
                min={1}
                max={350}
                step={1}
                value={vKmh}
                onChange={(e) => setVKmh(Number(e.target.value))}
              />
            </label>
            <label className="ctrl-label">
              <span>深衰落门限 = <strong>{thrDb} dB</strong></span>
              <input
                type="range"
                min={-20}
                max={-3}
                step={1}
                value={thrDb}
                onChange={(e) => setThrDb(Number(e.target.value))}
              />
            </label>
          </div>

          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, alignItems: 'center' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
              <span style={{ fontSize: '0.76rem', color: 'var(--c-ink-3)' }}>载频:</span>
              {FREQ_OPTIONS.map((f) => (
                <button
                  key={f}
                  type="button"
                  className={`chip-btn ${freqGhz === f ? 'active' : ''}`}
                  onClick={() => setFreqGhz(f)}
                >
                  {f} GHz
                </button>
              ))}
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
              <span style={{ fontSize: '0.76rem', color: 'var(--c-ink-3)' }}>散射角:</span>
              <button
                type="button"
                className={`chip-btn ${aoaMode === 'uniform' ? 'active' : ''}`}
                onClick={() => setAoaMode('uniform')}
              >
                均匀 360° (Clarke)
              </button>
              <button
                type="button"
                className={`chip-btn ${aoaMode === 'sector' ? 'active' : ''}`}
                onClick={() => setAoaMode('sector')}
              >
                扇区 60° (非对称)
              </button>
            </div>
          </div>

          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, alignItems: 'center' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
              <span style={{ fontSize: '0.76rem', color: 'var(--c-ink-3)' }}>衰落统计:</span>
              <button
                type="button"
                className={`chip-btn ${kMode === 'rayleigh' ? 'active' : ''}`}
                onClick={() => setKMode('rayleigh')}
              >
                瑞利 (无直射)
              </button>
              <button
                type="button"
                className={`chip-btn ${kMode === 'rician' ? 'active' : ''}`}
                onClick={() => setKMode('rician')}
              >
                莱斯 K={kDb} dB
              </button>
              {kMode === 'rician' && (
                <input
                  type="range"
                  min={0}
                  max={15}
                  step={1}
                  value={kDb}
                  onChange={(e) => setKDb(Number(e.target.value))}
                  style={{ width: 84 }}
                  aria-label="莱斯 K 因子"
                />
              )}
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
              <span style={{ fontSize: '0.76rem', color: 'var(--c-ink-3)' }}>对比时隙 T_slot:</span>
              <select
                value={slotS}
                onChange={(e) => setSlotS(Number(e.target.value))}
                style={{
                  fontSize: '0.76rem',
                  padding: '3px 6px',
                  borderRadius: 6,
                  border: '1px solid var(--c-line)',
                  background: 'var(--c-surface)',
                  color: 'var(--c-ink)',
                }}
              >
                {SLOT_OPTIONS.map((opt) => (
                  <option key={opt.label} value={opt.s}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>
          </div>
        </div>

        {/* Readout KPIs */}
        <div className="card" style={{ padding: '12px 14px', display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: 8 }}>
          <div>
            <div style={{ fontSize: '0.71rem', color: 'var(--c-ink-3)' }}>最大多普勒 f_m = v/λ</div>
            <div style={{ fontFamily: 'var(--font-mono)', fontWeight: 700, fontSize: '1.02rem', color: 'var(--c-beam)' }}>
              {fmHz.toFixed(1)} Hz
            </div>
            <div style={{ fontSize: '0.7rem', color: 'var(--c-ink-3)' }}>
              走完半波长 {fmtTime(halfWaveS)} · 去相关距离 {(corrDistM * 100).toFixed(1)} cm
            </div>
          </div>
          <div>
            <div style={{ fontSize: '0.71rem', color: 'var(--c-ink-3)' }}>
              相干时间 T_c（定义：0.423/f_m）
            </div>
            <div style={{ fontFamily: 'var(--font-mono)', fontWeight: 700, fontSize: '1.02rem', color: 'var(--c-amp)' }}>
              {fmtTime(tcGeomS)}
            </div>
            <div style={{ fontSize: '0.7rem', color: 'var(--c-ink-3)' }}>
              严格 0.5 相关 9/(16πf_m) = {fmtTime(tcCorr05S)}
            </div>
          </div>
          <div>
            <div style={{ fontSize: '0.71rem', color: 'var(--c-ink-3)' }}>
              电平穿越率 N_R（门限 {thrDb} dB）
            </div>
            <div style={{ fontFamily: 'var(--font-mono)', fontWeight: 600, fontSize: '0.88rem' }}>
              样本 {sim.lcrSample.lcrPerS.toFixed(1)} /s
              {kMode === 'rayleigh' && aoaMode === 'uniform' && (
                <span style={{ color: 'var(--c-ink-3)', marginLeft: 6 }}>
                  理论 {sim.lcrTheory.toFixed(1)} /s
                </span>
              )}
            </div>
          </div>
          <div>
            <div style={{ fontSize: '0.71rem', color: 'var(--c-ink-3)' }}>
              平均衰落持续 τ_fade · 快慢判定
            </div>
            <div style={{ fontFamily: 'var(--font-mono)', fontWeight: 600, fontSize: '0.88rem' }}>
              {fmtTime(sim.lcrSample.afdS)}
              {kMode === 'rayleigh' && aoaMode === 'uniform' && (
                <span style={{ color: 'var(--c-ink-3)', marginLeft: 5 }}>
                  (理 {fmtTime(sim.afdTheory)})
                </span>
              )}
            </div>
            <div
              style={{
                fontSize: '0.72rem',
                fontWeight: 700,
                color:
                  regime.regime === 'fast'
                    ? 'var(--c-warn)'
                    : regime.regime === 'transition'
                    ? 'var(--c-amp)'
                    : 'var(--c-ok)',
              }}
            >
              T_slot / T_c = {regime.ratio.toFixed(2)} → {regime.label}
            </div>
          </div>
        </div>
      </div>

      {/* Top main oscilloscope */}
      <div className="card" style={{ padding: '10px 12px', marginBottom: 12 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 4, flexWrap: 'wrap', gap: 6 }}>
          <span style={{ fontSize: '0.78rem', fontWeight: 600 }}>
            时域衰落包络 20lg|h(t)|（窗口 {fmtTime(winDurationS)}，红色阴影为低于 {thrDb} dB 深衰落）
          </span>
          <span style={{ fontSize: '0.72rem', fontFamily: 'var(--font-mono)', color: 'var(--c-ink-3)' }}>
            样本 N = {sim.nSamples} · 40 路正弦叠加 · 种子 #{seed}
          </span>
        </div>
        <svg viewBox={`0 0 ${oscW} ${oscH}`} style={{ width: '100%', height: 'auto', display: 'block' }}>
          <defs>
            <pattern id="s4-hatch" width="6" height="6" patternTransform="rotate(45)" patternUnits="userSpaceOnUse">
              <line x1="0" y1="0" x2="0" y2="6" stroke="var(--c-warn)" strokeWidth="1.5" strokeOpacity="0.45" />
            </pattern>
          </defs>
          {[-30, -20, -10, 0, 10].map((db) => (
            <g key={db}>
              <line
                x1={padL}
                y1={mapY(db)}
                x2={oscW - padR}
                y2={mapY(db)}
                stroke="var(--c-line)"
                strokeDasharray={db === 0 ? undefined : '3,3'}
              />
              <text x={padL - 6} y={mapY(db) + 3} textAnchor="end" fontSize="10" fill="var(--c-ink-3)" fontFamily="var(--font-mono)">
                {db}
              </text>
            </g>
          ))}
          {/* Deep fade shaded areas */}
          {fadePolys.map((pts, idx) => (
            <polygon key={idx} points={pts} fill="url(#s4-hatch)" />
          ))}
          {/* Threshold dashed line */}
          <line x1={padL} y1={thrY} x2={oscW - padR} y2={thrY} stroke="var(--c-warn)" strokeWidth="1.3" strokeDasharray="5,3" />
          <text x={oscW - padR - 4} y={thrY - 4} textAnchor="end" fontSize="10" fill="var(--c-warn)" fontFamily="var(--font-mono)">
            门限 {thrDb} dB
          </text>
          {/* Fading trace */}
          <path d={tracePath} fill="none" stroke="var(--c-beam)" strokeWidth="1.7" />
          {/* Slot duration bracket */}
          <g transform={`translate(${padL + 16}, ${padT + 10})`}>
            <line x1={0} y1={0} x2={slotWidthPx} y2={0} stroke="var(--c-amp)" strokeWidth="2.5" />
            <line x1={0} y1={-4} x2={0} y2={4} stroke="var(--c-amp)" strokeWidth="1.5" />
            <line x1={slotWidthPx} y1={-4} x2={slotWidthPx} y2={4} stroke="var(--c-amp)" strokeWidth="1.5" />
            <text x={slotWidthPx + 6} y={4} fontSize="10" fill="var(--c-amp)" fontFamily="var(--font-mono)" fontWeight={700}>
              时隙 {fmtTime(slotS)}
            </text>
          </g>
          {/* X axis labels */}
          <text x={padL} y={oscH - 6} fontSize="10" fill="var(--c-ink-3)" fontFamily="var(--font-mono)">0</text>
          <text x={padL + plotW / 2} y={oscH - 6} textAnchor="middle" fontSize="10" fill="var(--c-ink-3)" fontFamily="var(--font-mono)">
            时间 Δt（中点 {fmtTime(winDurationS / 2)}）
          </text>
          <text x={oscW - padR} y={oscH - 6} textAnchor="end" fontSize="10" fill="var(--c-ink-3)" fontFamily="var(--font-mono)">
            {fmtTime(winDurationS)}
          </text>
        </svg>
      </div>

      {/* Bottom twin panels: Doppler Spectrum & Temporal Autocorrelation (Wiener-Khinchin pair) */}
      <div className="ch12-s4-grid" style={{ gap: 12 }}>
        <div className="card" style={{ padding: '10px 12px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.76rem', marginBottom: 4 }}>
            <span style={{ fontWeight: 600 }}>多普勒功率谱 S(f)（Welch 样本 vs 理论 U 形谱）</span>
            <span style={{ fontFamily: 'var(--font-mono)', color: 'var(--c-ink-3)' }}>±f_m = ±{fmHz.toFixed(0)} Hz</span>
          </div>
          <svg viewBox={`0 0 ${psdW} ${psdH}`} style={{ width: '100%', height: 'auto', display: 'block' }}>
            <line x1={subL} y1={subT + subH} x2={psdW - subR} y2={subT + subH} stroke="var(--c-line)" />
            <line x1={subL + subW / 2} y1={subT} x2={subL + subW / 2} y2={subT + subH} stroke="var(--c-line)" strokeDasharray="3,3" />
            {[-1, 1].map((s) => {
              const x = subL + ((s * sim.effFm + fMaxPlot) / (2 * fMaxPlot)) * subW;
              return (
                <line key={s} x1={x} y1={subT} x2={x} y2={subT + subH} stroke="var(--c-approx)" strokeDasharray="4,3" />
              );
            })}
            <path d={psdSamplePath} fill="none" stroke="var(--c-beam)" strokeWidth="1.5" />
            {aoaMode === 'uniform' && (
              <path d={psdTheoryPath} fill="none" stroke="var(--c-ink)" strokeWidth="1.4" strokeDasharray="4,3" />
            )}
            <text x={subL} y={psdH - 6} fontSize="9.5" fill="var(--c-ink-3)" fontFamily="var(--font-mono)">
              −{fMaxPlot.toFixed(0)} Hz
            </text>
            <text x={subL + subW / 2} y={psdH - 6} textAnchor="middle" fontSize="9.5" fill="var(--c-ink-3)" fontFamily="var(--font-mono)">
              0
            </text>
            <text x={psdW - subR} y={psdH - 6} textAnchor="end" fontSize="9.5" fill="var(--c-ink-3)" fontFamily="var(--font-mono)">
              +{fMaxPlot.toFixed(0)} Hz
            </text>
            <text x={subL + 4} y={subT + 10} fontSize="9.5" fill="var(--c-ink-3)" fontFamily="var(--font-mono)">
              实线: 样本谱 · 虚线: Clarke U形 ({psdMaxVal.toExponential(1)})
            </text>
          </svg>
        </div>

        <div className="card" style={{ padding: '10px 12px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.76rem', marginBottom: 4 }}>
            <span style={{ fontWeight: 600 }}>时间自相关 R(Δt) vs J₀(2π f_m Δt)</span>
            <span style={{ fontFamily: 'var(--font-mono)', color: 'var(--c-amp)' }}>T_c = {fmtTime(tcGeomS)}</span>
          </div>
          <svg viewBox={`0 0 ${psdW} ${psdH}`} style={{ width: '100%', height: 'auto', display: 'block' }}>
            <line x1={subL} y1={zeroY} x2={psdW - subR} y2={zeroY} stroke="var(--c-line)" />
            <line x1={subL} y1={halfY} x2={psdW - subR} y2={halfY} stroke="var(--c-line)" strokeDasharray="3,3" />
            <text x={subL - 4} y={halfY + 3} textAnchor="end" fontSize="9.5" fill="var(--c-ink-3)" fontFamily="var(--font-mono)">0.5</text>
            <text x={subL - 4} y={zeroY + 3} textAnchor="end" fontSize="9.5" fill="var(--c-ink-3)" fontFamily="var(--font-mono)">0</text>
            {/* T_c vertical marker */}
            <line x1={tcLineX} y1={subT} x2={tcLineX} y2={subT + subH} stroke="var(--c-amp)" strokeWidth="1.5" strokeDasharray="4,2" />
            <text x={Math.min(psdW - 76, tcLineX + 4)} y={subT + 12} fontSize="9.5" fill="var(--c-amp)" fontFamily="var(--font-mono)" fontWeight={700}>
              T_c (0.423/f_m)
            </text>
            <path d={acfSamplePath} fill="none" stroke="var(--c-beam)" strokeWidth="1.6" />
            {aoaMode === 'uniform' && (
              <path d={acfTheoryPath} fill="none" stroke="var(--c-ink)" strokeWidth="1.4" strokeDasharray="4,3" />
            )}
            <text x={subL} y={psdH - 6} fontSize="9.5" fill="var(--c-ink-3)" fontFamily="var(--font-mono)">0</text>
            <text x={psdW - subR} y={psdH - 6} textAnchor="end" fontSize="9.5" fill="var(--c-ink-3)" fontFamily="var(--font-mono)">
              Δt = {fmtTime(acfMaxT)}
            </text>
          </svg>
        </div>
      </div>
    </div>
      </MathProse>
  );
}
