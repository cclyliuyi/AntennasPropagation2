import { memo, useEffect, useMemo, useRef, useState } from 'react';
import { RefreshCw, Link2 } from 'lucide-react';
import {
  CHANNEL_SYSTEM_PRESETS,
  type QuadrantId,
  buildTapsForRmsNs,
  classifyChannelQuadrant,
  generateTimeFreqChannel,
} from '../../kernel/channel/tdl';
import { coherenceBandwidthHz } from '../../kernel/channel/pdp';
import { coherenceTimeS, maxDopplerHz } from '../../kernel/channel/doppler';
import { useStreet } from '../../chapters/ch12/StreetContext.tsx';
import { streetTaps } from '../../chapters/ch12/channel.ts';
import { computeDelayStats } from '../../kernel/channel/pdp.ts';
import { StreetHeatmap, heatColor } from './StreetHeatmap.tsx';
import { MathProse } from '../RichText.tsx';

interface S5ChannelQuadrantsProps {
  externalPreset?: Record<string,unknown> | null;
  syncedRmsDelayNs?: number;
  syncedFmHz?: number;
  onQuadrantChange?: (
    quadrant: QuadrantId,
    diversityAvailable: Array<'space' | 'frequency' | 'time' | 'polarization'>,
    label: string,
  ) => void;
}

export const S5ChannelQuadrants = memo(function S5ChannelQuadrants({
  externalPreset,
  syncedRmsDelayNs,
  syncedFmHz,
  onQuadrantChange,
}: S5ChannelQuadrantsProps) {
  const [selectedSystemId, setSelectedSystemId] = useState('nr_mid');
  const {street, update} = useStreet();
  const [local,setLocal] = useState(false);
  const [rmsRef,setRmsNs] = useState(357);
  const [vRef,setVKmh] = useState(120);
  const [fRef,setFreqGhz] = useState(3.5);
  const rmsNs = local ? rmsRef : computeDelayStats(streetTaps(street).filter(t => Number.isFinite(t.pDb))).rmsDelayNs;
  const vKmh = local ? vRef : street.speedKmh;
  const freqGhz = local ? fRef : street.freqGhz;
  useEffect(() => {
    if (!externalPreset) return;
    const p = externalPreset;
    if (typeof p.systemId === 'string') applyPreset(p.systemId, true);
    if (typeof p.rmsNs === 'number') setRmsNs(Math.max(1,p.rmsNs));
    if (typeof p.vKmh === 'number') setVKmh(Math.max(1,p.vKmh));
    if (typeof p.freqGhz === 'number') setFreqGhz(Math.max(.1,p.freqGhz));
    if (typeof p.seed === 'number') setSeed(p.seed);
    setLocal(true);
  }, [externalPreset]);
  const [showGrid, setShowGrid] = useState(true);
  const [seed, setSeed] = useState(7);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const offRef = useRef<{ canvas: HTMLCanvasElement; ctx: CanvasRenderingContext2D; img: ImageData; w: number; h: number } | null>(null);

  const selectedSys =
    CHANNEL_SYSTEM_PRESETS.find((s) => s.id === selectedSystemId) ?? CHANNEL_SYSTEM_PRESETS[3];

  const activeSys = useMemo(() => local ? selectedSys : {...selectedSys, signalBwHz:street.bandwidthMHz*1e6},
    [local, selectedSys, street.bandwidthMHz]);
  const fmHz = maxDopplerHz(vKmh, freqGhz * 1e9);
  const bcHalfHz = coherenceBandwidthHz(rmsNs * 1e-9, 0.5);
  // A common carrier offset rotates the field but does not broaden the spectrum.
  const dopplers = street.rays.filter(r => r.amp > 0).map(r => fmHz * Math.cos(r.angleDeg * Math.PI / 180));
  const commonDoppler = !local && Math.max(...dopplers) - Math.min(...dopplers) < 1e-8;
  const tcGeomS = commonDoppler ? Infinity : coherenceTimeS(fmHz, 'geom');

  const wideClass = classifyChannelQuadrant(activeSys.signalBwHz, activeSys.slotDurationS, bcHalfHz, tcGeomS);
  const subClass = activeSys.subcarrierBwHz
    ? classifyChannelQuadrant(
        activeSys.subcarrierBwHz,
        activeSys.symbolDurationS ?? activeSys.slotDurationS,
        bcHalfHz,
        tcGeomS,
      )
    : null;

  useEffect(() => {
    onQuadrantChange?.(wideClass.quadrant, wideClass.diversityAvailable, wideClass.label);
  }, [wideClass.quadrant, wideClass.label, onQuadrantChange]);

  // Generate 2D doubly-selective H(t, f) grid from exact taps + Clarke SoS (Iron Rule #2)
  const tfGrid = useMemo(() => {
    if (!local) return null;
    const taps = buildTapsForRmsNs(rmsNs, 7);
    const tSpanS = Math.max(tcGeomS * 5, activeSys.slotDurationS * 4);
    const fSpanHz = Math.max(bcHalfHz * 5, Math.min(activeSys.signalBwHz, bcHalfHz * 14));
    return generateTimeFreqChannel({
      taps,
      fmHz,
      tSpanS,
      fSpanHz,
      nT: 128,
      nF: 128,
      seed,
      nSinPerTap: 20,
    });
  }, [local, rmsNs, fmHz, tcGeomS, bcHalfHz, activeSys.slotDurationS, activeSys.signalBwHz, seed]);

  // Draw 128x128 Canvas heatmap + white Tc x Bc coherence block + optional resource grid
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!tfGrid || !canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const { nT, nF, magDb, tGridS, fGridHz } = tfGrid;
    let slot = offRef.current;
    if (!slot || slot.w !== nT || slot.h !== nF) {
      const offscreen = document.createElement('canvas');
      offscreen.width = nT;
      offscreen.height = nF;
      const octx = offscreen.getContext('2d')!;
      slot = { canvas: offscreen, ctx: octx, img: octx.createImageData(nT, nF), w: nT, h: nF };
      offRef.current = slot;
    }
    const { canvas: offscreen, ctx: octx, img } = slot;
    for (let it = 0; it < nT; it++) {
      for (let jf = 0; jf < nF; jf++) {
        const db = magDb[it * nF + jf];
        const [r, g, b] = heatColor(db);
        // Flip y so higher frequency is at top
        const row = nF - 1 - jf;
        const off = (row * nT + it) * 4;
        img.data[off] = r;
        img.data[off + 1] = g;
        img.data[off + 2] = b;
        img.data[off + 3] = 255;
      }
    }

    octx.putImageData(img, 0, 0);
    ctx.imageSmoothingEnabled = true;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(offscreen, 0, 0, canvas.width, canvas.height);

    const tSpan = tGridS[nT - 1] - tGridS[0];
    const fSpan = fGridHz[nF - 1] - fGridHz[0];

    // Optional OFDM resource grid overlay
    if (showGrid) {
      ctx.strokeStyle = 'rgba(255,255,255,0.22)';
      ctx.lineWidth = 1;
      const stepT = Math.max(12, Math.round((activeSys.slotDurationS / tSpan) * canvas.width));
      for (let x = stepT; x < canvas.width; x += stepT) {
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x, canvas.height);
        ctx.stroke();
      }
      const stepF = Math.max(12, Math.round(((activeSys.subcarrierBwHz ?? activeSys.signalBwHz * 0.1) * 12 / fSpan) * canvas.height));
      for (let y = stepF; y < canvas.height; y += stepF) {
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(canvas.width, y);
        ctx.stroke();
      }
    }

    // White coherence block scale box (Tc x Bc)
    const boxW = Math.max(16, Math.min(canvas.width - 24, (tcGeomS / tSpan) * canvas.width));
    const boxH = Math.max(16, Math.min(canvas.height - 24, (bcHalfHz / fSpan) * canvas.height));
    const bx = 14;
    const by = canvas.height - boxH - 14;
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 2;
    ctx.strokeRect(bx, by, boxW, boxH);
    ctx.fillStyle = 'rgba(255,255,255,0.9)';
    ctx.fillRect(bx + 2, by + 2, Math.min(132, canvas.width - bx - 6), 18);
    ctx.fillStyle = '#264467';
    ctx.font = 'bold 11px ui-monospace, monospace';
    ctx.fillText('相干块 T_c × B_c', bx + 6, by + 14);
  }, [tfGrid, showGrid, activeSys, tcGeomS, bcHalfHz]);

  const applyPreset = (sysId: string, compare = local) => {
    setSelectedSystemId(sysId);
    const p = CHANNEL_SYSTEM_PRESETS.find((s) => s.id === sysId);
    if (p && !compare) {
      update({ bandwidthMHz:p.signalBwHz / 1e6 });
    } else if (p) {
      setRmsNs(p.defaultRmsNs);
      setVKmh(p.defaultVkmh);
      setFreqGhz(p.defaultFreqGhz);
    }
  };

  // Log-log quadrant SVG coordinates: [-3, +3] in log10(B/Bc) and log10(T/Tc)
  const qW = 340;
  const qH = 268;
  const qL = 44;
  const qR = 16;
  const qT = 20;
  const qB = 34;
  const pW = qW - qL - qR;
  const pH = qH - qT - qB;
  const mapLogX = (ratio: number) => {
    const lg = Math.max(-3, Math.min(3, Math.log10(Math.max(1e-4, ratio))));
    return qL + ((lg + 3) / 6) * pW;
  };
  const mapLogY = (ratio: number) => {
    const lg = Math.max(-3, Math.min(3, Math.log10(Math.max(1e-4, ratio))));
    return qT + ((3 - lg) / 6) * pH;
  };
  const midX = mapLogX(1);
  const midY = mapLogY(1);

  const fmtHz = (hz: number) => (!Number.isFinite(hz) ? '∞' : hz >= 1e6 ? `${(hz / 1e6).toFixed(2)} MHz` : `${(hz / 1e3).toFixed(1)} kHz`);
  const fmtMs = (s: number) => (!Number.isFinite(s) ? '∞' : s >= 1e-3 ? `${(s * 1e3).toFixed(2)} ms` : `${(s * 1e6).toFixed(0)} μs`);

  return (
    <MathProse>
    <div className="sandbox-card probe12" id="sandbox-S5">
      <div className="sandbox-head">
        <div>
          <span className="sandbox-kicker">交互仿真实验 S5 · 四象限信道分类与时频热图</span>
          <h4 className="sandbox-title">一条频响曲线和一段时间记录，在时频图上哪里相交？</h4>
        </div>
        <div className="sandbox-actions">
          <button type="button" className="p12-tiny" aria-pressed={!local} onClick={()=>setLocal(false)}>
            <Link2 size={13}/> 同步 S3、S4 · 共享街道
          </button>
          <button type="button" className="p12-tiny" aria-pressed={local} onClick={()=>{setLocal(true); applyPreset(selectedSystemId,true)}}>
            独立统计对照 · 七个抽头
          </button>
          {local && <button type="button" className="btn btn-sm" onClick={() => setSeed((s) => s + 1)}>
            <RefreshCw size={13} /> 换一组 (#{seed})
          </button>}
        </div>
      </div>

      <p className="p12-note">{local ?
        '独立对照采用指数功率谱和各抽头独立的散射过程。切换制式会同时更换载频、速度、时延和资源参数，不改全章街道。' :
        '当前沿用共享街道的逐路时延、功率、来向与初相。选制式只调整共享带宽和本台时隙、子载波参数。比较实心点的整段信号与空心点的单个子载波。'}</p>
      {/* System Preset Chips */}
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginBottom: 12 }}>
        {CHANNEL_SYSTEM_PRESETS.map((sys) => (
          <button
            key={sys.id}
            type="button"
            className={`chip-btn ${sys.id === selectedSystemId ? 'active' : ''}`}
            onClick={() => applyPreset(sys.id)}
          >
            {sys.shortName}
          </button>
        ))}
      </div>

      <div className="ch12-s5-grid" style={{ gap: 14 }}>
        {/* Left: 4-Quadrant Map */}
        <div className="card" style={{ padding: '12px 14px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
            <span style={{ fontSize: '0.8rem', fontWeight: 600 }}>四象限对数图（空心点 = 单子载波）</span>
            <span
              style={{
                fontSize: '0.74rem',
                fontFamily: 'var(--font-mono)',
                fontWeight: 700,
                color: wideClass.isSelective || wideClass.isFast ? 'var(--c-beam)' : 'var(--c-ok)',
              }}
            >
              {wideClass.label}
            </span>
          </div>

          <svg viewBox={`0 0 ${qW} ${qH}`} style={{ width: '100%', height: 'auto', display: 'block' }}>
            {/* Quadrant fills */}
            <rect x={qL} y={midY} width={midX - qL} height={qT + pH - midY} fill="var(--c-ok)" fillOpacity="0.06" />
            <rect x={midX} y={midY} width={qL + pW - midX} height={qT + pH - midY} fill="var(--c-beam)" fillOpacity="0.06" />
            <rect x={qL} y={qT} width={midX - qL} height={midY - qT} fill="var(--c-amp)" fillOpacity="0.06" />
            <rect x={midX} y={qT} width={qL + pW - midX} height={midY - qT} fill="var(--c-warn)" fillOpacity="0.08" />

            {/* Axes & Divider */}
            <rect x={qL} y={qT} width={pW} height={pH} fill="none" stroke="var(--c-line)" />
            <line x1={midX} y1={qT} x2={midX} y2={qT + pH} stroke="var(--c-ink-3)" strokeDasharray="4,3" />
            <line x1={qL} y1={midY} x2={qL + pW} y2={midY} stroke="var(--c-ink-3)" strokeDasharray="4,3" />

            {/* Quadrant titles */}
            <text x={qL + 6} y={qT + 14} fontSize="9.5" fill="var(--c-amp)" fontWeight={700}>平坦 · 快衰落</text>
            <text x={qL + pW - 6} y={qT + 14} textAnchor="end" fontSize="9.5" fill="var(--c-warn)" fontWeight={700}>频率选择 · 快衰落</text>
            <text x={qL + 6} y={qT + pH - 6} fontSize="9.5" fill="var(--c-ok)" fontWeight={700}>平坦 · 慢衰落</text>
            <text x={qL + pW - 6} y={qT + pH - 6} textAnchor="end" fontSize="9.5" fill="var(--c-beam)" fontWeight={700}>频率选择 · 慢衰落</text>

            {/* All 6 system presets */}
            {CHANNEL_SYSTEM_PRESETS.map((sys) => {
              const isAct = sys.id === selectedSystemId;
              const wc = classifyChannelQuadrant(isAct ? activeSys.signalBwHz : sys.signalBwHz, sys.slotDurationS, bcHalfHz, tcGeomS);
              const wx = mapLogX(wc.bwRatio);
              const wy = mapLogY(wc.timeRatio);
              const sc = sys.subcarrierBwHz
                ? classifyChannelQuadrant(
                    sys.subcarrierBwHz,
                    sys.symbolDurationS ?? sys.slotDurationS,
                    bcHalfHz,
                    tcGeomS,
                  )
                : null;
              const sx = sc ? mapLogX(sc.bwRatio) : wx;
              const sy = sc ? mapLogY(sc.timeRatio) : wy;

              return (
                <g key={sys.id} style={{ cursor: 'pointer' }} onClick={() => applyPreset(sys.id)}>
                  {sc && (
                    <line
                      x1={wx}
                      y1={wy}
                      x2={sx}
                      y2={sy}
                      stroke={isAct ? 'var(--c-beam)' : 'var(--c-ink-3)'}
                      strokeWidth={isAct ? 1.8 : 1}
                      strokeDasharray={isAct ? undefined : '2,2'}
                      opacity={isAct ? 0.95 : 0.45}
                    />
                  )}
                  <circle
                    cx={wx}
                    cy={wy}
                    r={isAct ? 5.5 : 3.5}
                    fill={isAct ? 'var(--c-beam)' : 'var(--c-ink-2)'}
                    stroke="var(--c-surface)"
                    strokeWidth="1.2"
                  />
                  {sc && (
                    <circle
                      cx={sx}
                      cy={sy}
                      r={isAct ? 4.5 : 3}
                      fill="var(--c-surface)"
                      stroke={isAct ? 'var(--c-ok)' : 'var(--c-ink-3)'}
                      strokeWidth={isAct ? 2 : 1.2}
                    />
                  )}
                  {isAct && <text
                    x={wx + (wx > qL + pW * 0.72 ? -7 : 7)}
                    y={Math.min(qT + pH - 22, Math.max(qT + 30, wy - 4))}
                    textAnchor={wx > qL + pW * 0.72 ? 'end' : 'start'}
                    fontSize={isAct ? '10' : '8.8'}
                    fontWeight={isAct ? 700 : 500}
                    fill={isAct ? 'var(--c-ink)' : 'var(--c-ink-3)'}
                  >
                    {sys.shortName}
                  </text>}
                </g>
              );
            })}

            {/* Axis ticks */}
            {[-3, -1, 0, 1, 3].map((p) => (
              <g key={p}>
                <text x={mapLogX(Math.pow(10, p))} y={qH - 18} textAnchor="middle" fontSize="9" fill="var(--c-ink-3)" fontFamily="var(--font-mono)">
                  10^{p}
                </text>
                <text x={qL - 5} y={mapLogY(Math.pow(10, p)) + 3} textAnchor="end" fontSize="9" fill="var(--c-ink-3)" fontFamily="var(--font-mono)">
                  10^{p}
                </text>
              </g>
            ))}
            <text x={qL + pW / 2} y={qH - 4} textAnchor="middle" fontSize="10" fill="var(--c-ink-2)">
              信号带宽 / 相干带宽 (B_sig / B_c)
            </text>
            <text
              x={12}
              y={qT + pH / 2}
              textAnchor="middle"
              fontSize="10"
              fill="var(--c-ink-2)"
              transform={`rotate(-90 12 ${qT + pH / 2})`}
            >
              时隙 / 相干时间 (T / T_c)
            </text>
          </svg>

          <p className="p12-note">均方根时延 {rmsNs.toFixed(1)} ns，最大可能频移 {fmHz.toFixed(1)} Hz。{commonDoppler ? '各路频移相同，幅度不随时间起伏。' : '按均匀散射估计相干时间，边界附近是过渡区。'}少数确定路径可能产生周期性零点，请同时看实际切片。</p>
          {subClass && (
            <div
              style={{
                marginTop: 6,
                padding: '6px 9px',
                borderRadius: 6,
                background: 'var(--c-surface-2)',
                fontSize: '0.76rem',
                lineHeight: 1.5,
              }}
            >
              <strong>比较观测范围。</strong>
              {activeSys.shortName} 宽带整信号 ({fmtHz(activeSys.signalBwHz)}) 在一个时隙内属 <strong>{wideClass.label}</strong>，
              单子载波 ({fmtHz(activeSys.subcarrierBwHz!)}) 在一个符号内属{' '}
              <strong style={{ color: 'var(--c-ok)' }}>{subClass.label}</strong>。
            </div>
          )}
        </div>

        {/* Right: 2D |H(t, f)| Heatmap */}
        <div className="card" style={{ padding: '12px 14px', display: 'flex', flexDirection: 'column', gap: 8 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 6 }}>
            <span style={{ fontSize: '0.8rem', fontWeight: 600 }}>
              二维时频信道 |H(t, f)|
            </span>
            <label style={{ fontSize: '0.74rem', display: 'flex', alignItems: 'center', gap: 4, cursor: 'pointer' }}>
              <input type="checkbox" checked={showGrid} onChange={(e) => setShowGrid(e.target.checked)} />
              叠加资源网格
            </label>
          </div>

          {tfGrid ? <>
          <canvas
            ref={canvasRef}
            width={340}
            height={224}
            style={{ width: '100%', height: 'auto', borderRadius: 6, border: '1px solid var(--c-line)', display: 'block' }}
          />

          <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.72rem', fontFamily: 'var(--font-mono)', color: 'var(--c-ink-3)' }}>
            <span>横轴时间跨度: {fmtMs(tfGrid.tGridS[tfGrid.nT - 1])}</span>
            <span>纵轴频率跨度: {fmtHz(tfGrid.fGridHz[tfGrid.nF - 1] - tfGrid.fGridHz[0])}</span>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 8 }}>
            <label className="ctrl-label">
              <span>σ_τ = <strong>{rmsNs} ns</strong></span>
              <input type="range" min={15} max={1800} step={5} value={rmsNs} onChange={(e) => setRmsNs(Number(e.target.value))} />
            </label>
            <label className="ctrl-label">
              <span>车速 v = <strong>{vKmh} km/h</strong></span>
              <input type="range" min={1} max={350} step={1} value={vKmh} onChange={(e) => setVKmh(Number(e.target.value))} />
            </label>
            <label className="ctrl-label">
              <span>载频 = <strong>{freqGhz} GHz</strong></span>
              <input
                type="range"
                min={0.9}
                max={28}
                step={0.1}
                value={freqGhz}
                onChange={(e) => setFreqGhz(Number(e.target.value))}
              />
            </label>
          </div>

          </> : <StreetHeatmap showGrid={showGrid} slotS={activeSys.slotDurationS}
            stepHz={activeSys.subcarrierBwHz ? 12 * activeSys.subcarrierBwHz : activeSys.signalBwHz}
            bcHz={bcHalfHz} tcS={tcGeomS} />}
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, fontSize: '0.73rem', fontFamily: 'var(--font-mono)', color: 'var(--c-ink-2)' }}>
            <span>B_c ≈ 1/(5σ_τ) = <strong>{fmtHz(bcHalfHz)}</strong></span>
            <span>{commonDoppler ? '补偿共同频移后 T_c = ' : 'T_c ≈ 0.423/f_m = '}<strong>{fmtMs(tcGeomS)}</strong></span>
            <span>可尝试的分集方式　{wideClass.diversityAvailable.map((d) => ({ space: '空间', frequency: '频率', time: '时间', polarization: '极化' }[d])).join(' / ')}</span>
          </div>
        </div>
      </div>
    </div>
      </MathProse>
  );
});
