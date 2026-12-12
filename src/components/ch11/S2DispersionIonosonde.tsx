import { memo, useEffect, useMemo, useRef, useState } from 'react';
import { Play, Pause, RotateCcw, Sparkles } from 'lucide-react';
import {
  ChapmanLayerParams,
  SINGLE_F2_LAYER,
  electronDensityFromFpMhz,
  generateIonogram,
  plasmaDispersion,
  plasmaFreqMhz,
  verticalSounding,
} from '../../kernel/propIono/index.ts';
import { useElementVisible } from '../../hooks/useElementVisible.ts';
import { MathProse } from '../RichText.tsx';

interface S2DispersionIonosondeProps {
  globalLayers: ChapmanLayerParams[];
  globalChiDeg: number;
  externalPreset?: { freqMhz?: number; profileMode?: 'singleF2' | 'global' | 'unknown'; seq?: number } | null;
  onGate1Pass?: (foFound: number, nmFound: number) => void;
}

export const S2DispersionIonosonde = memo(function S2DispersionIonosonde({
  globalLayers,
  globalChiDeg,
  externalPreset,
  onGate1Pass,
}: S2DispersionIonosondeProps) {
  const [freqMhz, setFreqMhz] = useState(7.0);
  const [profileMode, setProfileMode] = useState<'singleF2' | 'global' | 'unknown'>('singleF2');
  const [sweeping, setSweeping] = useState(false);
  const [showOX, setShowOX] = useState(false);
  const [unknownSeed, setUnknownSeed] = useState(1102);

  // Gate G1 user submission inputs
  const [g1FoInput, setG1FoInput] = useState('');
  const [g1NmInput, setG1NmInput] = useState('');
  const [g1Msg, setG1Msg] = useState<{ ok: boolean; text: string } | null>(null);

  const rootRef = useRef<HTMLDivElement | null>(null);
  const packetGroupRef = useRef<SVGGElement | null>(null);
  const visible = useElementVisible(rootRef);
  const sweepFreqRef = useRef(freqMhz);
  const packetPhaseRef = useRef(0.28);

  useEffect(() => {
    if (!sweeping) {
      sweepFreqRef.current = freqMhz;
    }
  }, [freqMhz, sweeping]);

  useEffect(() => {
    if (!externalPreset) return;
    if (externalPreset.profileMode) setProfileMode(externalPreset.profileMode);
    if (externalPreset.freqMhz !== undefined) {
      sweepFreqRef.current = externalPreset.freqMhz;
      setFreqMhz(externalPreset.freqMhz);
    }
  }, [externalPreset]);

  // Sweep frequency smoothly up to 13.5 MHz (paused when offscreen)
  useEffect(() => {
    if (!sweeping || !visible) return;
    if (sweepFreqRef.current >= 13.45) {
      sweepFreqRef.current = 1.0;
      setFreqMhz(1.0);
    }
    let raf = 0;
    let last = performance.now();
    let lastCommitted = Math.round(sweepFreqRef.current * 20) / 20;
    const tick = (now: number) => {
      const dt = Math.min(0.05, Math.max(0, (now - last) / 1000));
      last = now;
      sweepFreqRef.current += dt * 1.6;
      if (sweepFreqRef.current >= 13.5) {
        sweepFreqRef.current = 13.5;
        setFreqMhz(13.5);
        setSweeping(false);
        return;
      }
      const quantized = Math.round(sweepFreqRef.current * 20) / 20;
      if (quantized !== lastCommitted) {
        lastCommitted = quantized;
        setFreqMhz(quantized);
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [sweeping, visible]);

  // Deterministic unknown layer for Gate G1 (Nm in [3, 15] * 1e11 m^-3)
  const unknownLayer = useMemo<ChapmanLayerParams[]>(() => {
    const frac = ((unknownSeed * 9301 + 49297) % 233280) / 233280;
    const nm = (3.5 + frac * 11.0) * 1e11;
    const hm = 270 + Math.round(frac * 70);
    return [{ id: 'F2', enabled: true, Nm: nm, hm, H: 48 }];
  }, [unknownSeed]);

  const activeLayers =
    profileMode === 'singleF2'
      ? SINGLE_F2_LAYER
      : profileMode === 'unknown'
        ? unknownLayer
        : globalLayers;
  const activeChi = profileMode === 'global' ? globalChiDeg : 0;

  const ionogram = useMemo(
    () => generateIonogram(activeLayers, activeChi, 1.0, 14.0, 130, showOX ? 50 : 0),
    [activeLayers, activeChi, showOX],
  );

  const sounding = useMemo(
    () => verticalSounding(freqMhz, activeLayers, activeChi, showOX ? 50 : 0),
    [freqMhz, activeLayers, activeChi, showOX],
  );

  const disp = useMemo(
    () => plasmaDispersion(freqMhz, ionogram.foPeakMhz),
    [freqMhz, ionogram.foPeakMhz],
  );

  // Build dispersion SVG paths (f/fp in [0.2, 4.0])
  const dispPaths = useMemo(() => {
    const mapX = (r: number) => 36 + (r / 4.0) * 238;
    const mapY = (v: number) => 210 - (Math.min(4.0, v) / 4.0) * 184;
    const nPts: string[] = [];
    const vpPts: string[] = [];
    for (let r = 1.01; r <= 4.0; r += 0.04) {
      const n = Math.sqrt(1 - 1 / (r * r));
      nPts.push(`${mapX(r).toFixed(1)},${mapY(n).toFixed(1)}`);
      const vp = 1 / n;
      if (vp <= 4.0) {
        vpPts.push(`${mapX(r).toFixed(1)},${mapY(vp).toFixed(1)}`);
      }
    }
    const curRatio = ionogram.foPeakMhz > 0 ? freqMhz / ionogram.foPeakMhz : 4;
    return {
      nPath: `M${nPts.join(' L')}`,
      vpPath: `M${vpPts.join(' L')}`,
      curX: mapX(Math.min(4.0, Math.max(0.05, curRatio))),
      curRatio,
      cutoffX: mapX(1.0),
      mapY,
    };
  }, [freqMhz, ionogram.foPeakMhz]);

  // Build ionogram O & X SVG traces up to current freqMhz (or full if not sweeping)
  const ionoPaths = useMemo(() => {
    const mapX = (f: number) => 38 + ((f - 1) / 13) * 238;
    const mapY = (h: number) => 214 - (Math.min(700, h) / 700) * 188;
    const oSegs: string[] = [];
    const xSegs: string[] = [];
    let curO: string[] = [];
    let curX: string[] = [];

    for (const pt of ionogram.points) {
      if (sweeping && pt.freqMhz > freqMhz) break;
      if (pt.virtualHeightKm !== null && pt.virtualHeightKm <= 700) {
        curO.push(`${mapX(pt.freqMhz).toFixed(1)},${mapY(pt.virtualHeightKm).toFixed(1)}`);
      } else if (curO.length > 1) {
        oSegs.push(`M${curO.join(' L')}`);
        curO = [];
      } else {
        curO = [];
      }

      if (showOX && pt.xVirtualHeightKm !== null && pt.xVirtualHeightKm <= 700) {
        curX.push(`${mapX(pt.freqMhz).toFixed(1)},${mapY(pt.xVirtualHeightKm).toFixed(1)}`);
      } else if (curX.length > 1) {
        xSegs.push(`M${curX.join(' L')}`);
        curX = [];
      } else {
        curX = [];
      }
    }
    if (curO.length > 1) oSegs.push(`M${curO.join(' L')}`);
    if (curX.length > 1) xSegs.push(`M${curX.join(' L')}`);

    return { oSegs, xSegs, mapX, mapY };
  }, [ionogram, sweeping, freqMhz, showOX]);

  // Gentle vertical wave packet bounce animation driven directly via SVG ref (0 React re-renders, paused offscreen)
  const soundingRef = useRef(sounding);
  soundingRef.current = sounding;

  useEffect(() => {
    const reduced = typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    const updateDom = () => {
      const grp = packetGroupRef.current;
      if (!grp) return;
      const snd = soundingRef.current;
      const ph = packetPhaseRef.current;
      let hKm: number;
      if (snd.penetrates || snd.trueHeightKm === null) {
        hKm = ph * 520;
      } else {
        const u = ph < 0.5 ? ph * 2 : (1 - ph) * 2;
        const ease = 1 - (1 - u) * (1 - u);
        hKm = ease * snd.trueHeightKm;
      }
      const py = 214 - (hKm / 520) * 188;
      grp.setAttribute('transform', `translate(118, ${py.toFixed(1)})`);
    };

    updateDom();
    if (reduced || !visible) return;
    let raf = 0;
    let last = performance.now();
    const tick = (now: number) => {
      const dt = Math.min(0.05, Math.max(0, (now - last) / 1000));
      last = now;
      packetPhaseRef.current = (packetPhaseRef.current + dt * 0.42) % 1;
      updateDom();
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [visible, sounding]);

  const checkGate1 = () => {
    const fVal = parseFloat(g1FoInput);
    const nmVal = parseFloat(g1NmInput); // in 1e11 m^-3
    if (!Number.isFinite(fVal) || !Number.isFinite(nmVal)) {
      setG1Msg({ ok: false, text: '请输入临界频率（MHz）和峰值电子密度（×10¹¹ m⁻³）。' });
      return;
    }
    const trueFo = ionogram.foPeakMhz;
    const trueNm11 = electronDensityFromFpMhz(trueFo) / 1e11;
    const foOk = Math.abs(fVal - trueFo) <= 0.2;
    const nmOk = Math.abs(nmVal - trueNm11) / trueNm11 <= 0.06;
    if (foOk && nmOk) {
      setG1Msg({
        ok: true,
        text: `已达标！真实 f_o = ${trueFo.toFixed(2)} MHz，N_m = ${trueNm11.toFixed(2)} × 10¹¹ m⁻³。N_m = f_o² / 80.6 —— 测高仪用一个频率读数，量出了三百千米高处的电子密度！`,
      });
      onGate1Pass?.(trueFo, trueNm11 * 1e11);
    } else {
      setG1Msg({
        ok: false,
        text: `再核对一下：${!foOk ? `临界频率应在电离图迹线陡然上翘并中断的位置（误差须 ≤ 0.2 MHz）；` : ''}${!nmOk ? `电子密度用 N_m = (f_o[Hz])² / 80.62 折算（误差须 ≤ 6%）。` : ''}`,
      });
    }
  };

  return (
    <MathProse>
    <div ref={rootRef} className="sbx" id="sandbox-S2">
      <div className="sbx-h">
        <span className="tag-badge">S2 · 等离子体色散仪与虚拟测高仪</span>
        <span className="tag-badge warn">模型剖面</span>
        <span style={{ flex: 1 }} />
        <div className="seg">
          <button type="button" aria-pressed={profileMode === 'singleF2'} onClick={() => setProfileMode('singleF2')}>
            单层 F2（G-04）
          </button>
          <button type="button" aria-pressed={profileMode === 'global'} onClick={() => setProfileMode('global')}>
            全局剖面
          </button>
          <button type="button" aria-pressed={profileMode === 'unknown'} onClick={() => setProfileMode('unknown')}>
            G1 未知层挑战
          </button>
        </div>
      </div>

      {/* Controls */}
      <div style={{ padding: '10px 14px', borderBottom: '1px solid var(--c-rule)', display: 'flex', alignItems: 'center', gap: 14, flexWrap: 'wrap' }}>
        <label className="sl" style={{ flex: 1, minWidth: 220 }}>
          <span className="lb">
            <span>探测频率 f</span>
            <b className="num">{freqMhz.toFixed(2)} MHz</b>
          </span>
          <input
            type="range"
            min={1.0}
            max={14.0}
            step={0.05}
            value={freqMhz}
            onChange={(e) => {
              setSweeping(false);
              setFreqMhz(parseFloat(e.target.value));
            }}
          />
        </label>

        <div className="row" style={{ gap: 8 }}>
          <button
            type="button"
            className="ibtn sm pri"
            onClick={() => {
              if (!sweeping && freqMhz >= 13.4) setFreqMhz(1.0);
              setSweeping((s) => !s);
            }}
          >
            {sweeping ? <Pause size={13} /> : <Play size={13} />}
            {sweeping ? '暂停扫频' : '扫频生成电离图'}
          </button>
          <label style={{ display: 'inline-flex', alignItems: 'center', gap: 5, fontSize: 12.5, cursor: 'pointer' }}>
            <input type="checkbox" checked={showOX} onChange={(e) => setShowOX(e.target.checked)} />
            <span>地磁场 O/X 分裂 (50 μT)</span>
          </label>
        </div>
      </div>

      {/* Three-panel stage */}
      <div className="ch11-s2-grid" style={{ padding: 14 }}>
        {/* Panel 1: Dispersion curves n, vp/c, vg/c (IRON RULE #4) */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          <div style={{ fontSize: 12, fontWeight: 600, color: 'var(--c-ink2)' }}>
            ① 等离子体色散关系（峰值 f_p = {profileMode === 'unknown' ? '???' : `${ionogram.foPeakMhz.toFixed(2)} MHz`}）
          </div>
          <svg viewBox="0 0 292 240" style={{ width: '100%', height: 'auto', background: 'var(--c-sunk)', borderRadius: 8, border: '1px solid var(--c-rule)' }} role="img" aria-label="等离子体折射率、相速与群速色散曲线">
            {/* Cutoff hatched region f < fp */}
            <defs>
              <pattern id="ch11-s2-cut" width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
                <line x1="0" y1="0" x2="0" y2="6" stroke="var(--c-warn)" strokeWidth="1.2" strokeOpacity="0.45" />
              </pattern>
            </defs>
            <rect x={36} y={26} width={dispPaths.cutoffX - 36} height={184} fill="url(#ch11-s2-cut)" />
            <text x={(36 + dispPaths.cutoffX) / 2} y={118} textAnchor="middle" fontSize={10.5} fill="var(--c-warn)" fontWeight={600}>
              截止区
            </text>
            <text x={(36 + dispPaths.cutoffX) / 2} y={132} textAnchor="middle" fontSize={9.5} fill="var(--c-warn)">
              f &lt; f_p
            </text>

            {/* c reference line (y = 1) */}
            <line x1={36} y1={dispPaths.mapY(1)} x2={274} y2={dispPaths.mapY(1)} stroke="var(--c-rule2)" strokeDasharray="4 3" />
            <text x={112} y={dispPaths.mapY(1) - 4} textAnchor="start" fontSize={9.5} fill="var(--c-ink3)" fontFamily="var(--f-mono)">
              1.0 (c)
            </text>

            {/* Axes */}
            <line x1={36} y1={210} x2={274} y2={210} stroke="var(--c-ink3)" />
            <line x1={36} y1={26} x2={36} y2={210} stroke="var(--c-ink3)" />

            {/* Curves */}
            <path d={dispPaths.vpPath} fill="none" stroke="var(--c-phase)" strokeWidth={2} />
            <path d={dispPaths.nPath} fill="none" stroke="var(--c-beam)" strokeWidth={2.2} />

            {/* Current frequency vertical cursor */}
            <line x1={dispPaths.curX} y1={26} x2={dispPaths.curX} y2={210} stroke="var(--c-ink)" strokeWidth={1.2} strokeDasharray="3 3" />

            {/* Labels */}
            <text x={210} y={dispPaths.mapY(1.22)} fontSize={10} fill="var(--c-phase)" fontFamily="var(--f-mono)">v_p / c &gt; 1</text>
            <text x={182} y={dispPaths.mapY(0.66)} fontSize={10} fill="var(--c-beam)" fontFamily="var(--f-mono)">n = v_g / c &lt; 1</text>
            <text x={155} y={232} textAnchor="middle" fontSize={10.5} fill="var(--c-ink2)" fontFamily="var(--f-mono)">f / f_p</text>
            {[1, 2, 3, 4].map((r) => (
              <text key={r} x={36 + (r / 4) * 238} y={222} textAnchor="middle" fontSize={9.5} fill="var(--c-ink3)" fontFamily="var(--f-mono)">
                {r}
              </text>
            ))}
          </svg>

          {/* IRON RULE #4: Always pair v_p > c with v_g < c and v_p * v_g = c^2 on the same screen */}
          <div style={{ padding: '8px 10px', borderRadius: 6, background: 'var(--c-sunk)', fontSize: 12, display: 'grid', gap: 4 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between' }}>
              <span>折射率 n = v_g / c</span>
              <strong className="num" style={{ color: disp.cutoff ? 'var(--c-warn)' : 'var(--c-beam)' }}>
                {disp.cutoff ? `纯虚数 (j${disp.imagN.toFixed(2)}) · 全反射` : disp.n.toFixed(4)}
              </strong>
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between' }}>
              <span>相速 v_p / c（等相位面）</span>
              <strong className="num" style={{ color: 'var(--c-phase)' }}>
                {disp.cutoff ? '截止' : `${disp.vpOverC.toFixed(4)} c`}
              </strong>
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between' }}>
              <span>群速 v_g / c（能量与信息）</span>
              <strong className="num" style={{ color: 'var(--c-beam)' }}>
                {disp.cutoff ? '0（折返）' : `${disp.vgOverC.toFixed(4)} c`}
              </strong>
            </div>
            <div style={{ borderTop: '1px solid var(--c-rule)', paddingTop: 4, fontSize: 11.5, color: 'var(--c-ink2)' }}>
              守恒检验：<strong className="num">v_p · v_g = {disp.vpVgOverC2.toFixed(6)} c²</strong>（信息与能量以群速 v_g &lt; c 传播，不违反相对论）
            </div>
          </div>
        </div>

        {/* Panel 2: Vertical Sounding Wave-Packet Bounce */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          <div style={{ fontSize: 12, fontWeight: 600, color: 'var(--c-ink2)' }}>
            ② 垂直探测波包（按当地群速 v_g 爬升）
          </div>
          <svg viewBox="0 0 220 240" style={{ width: '100%', height: 'auto', background: 'var(--c-sunk)', borderRadius: 8, border: '1px solid var(--c-rule)' }} role="img" aria-label="垂直探测波包在电离层内减速折返动画">
            {/* Glowing F2 band */}
            <rect x={36} y={40} width={164} height={105} fill="var(--c-beam)" fillOpacity={0.14} rx={4} />
            <line x1={36} y1={214} x2={200} y2={214} stroke="var(--c-ink2)" strokeWidth={2} />

            {/* Altitude axis */}
            {[0, 100, 200, 300, 400, 500].map((h) => {
              const y = 214 - (h / 520) * 188;
              return (
                <g key={h}>
                  <line x1={36} y1={y} x2={200} y2={y} stroke="var(--c-rule)" strokeDasharray="2 3" />
                  <text x={32} y={y + 3} textAnchor="end" fontSize={9.5} fill="var(--c-ink3)" fontFamily="var(--f-mono)">{h}</text>
                </g>
              );
            })}

            {/* True height turning line */}
            {!sounding.penetrates && sounding.trueHeightKm !== null && (
              <g>
                <line
                  x1={36}
                  y1={214 - (sounding.trueHeightKm / 520) * 188}
                  x2={200}
                  y2={214 - (sounding.trueHeightKm / 520) * 188}
                  stroke="var(--c-beam)"
                  strokeWidth={1.6}
                  strokeDasharray="4 2"
                />
                <text
                  x={196}
                  y={214 - (sounding.trueHeightKm / 520) * 188 - 4}
                  textAnchor="end"
                  fontSize={10}
                  fill="var(--c-beam)"
                  fontFamily="var(--f-mono)"
                >
                  真高 h_r = {sounding.trueHeightKm.toFixed(1)} km
                </text>
              </g>
            )}

            {/* Vertical propagation beam */}
            <line
              x1={118}
              y1={214}
              x2={118}
              y2={sounding.penetrates ? 24 : 214 - ((sounding.trueHeightKm ?? 300) / 520) * 188}
              stroke={sounding.penetrates ? 'var(--c-approx)' : 'var(--c-beam)'}
              strokeWidth={1.8}
              strokeDasharray={sounding.penetrates ? '5 4' : undefined}
            />

            {/* Moving wave packet (ref-animated, zero React renders) */}
            <g ref={packetGroupRef} transform="translate(118, 160)">
              <ellipse cx={0} cy={0} rx={18} ry={7} fill={sounding.penetrates ? 'var(--c-warn)' : 'var(--c-beam)'} fillOpacity={0.25} stroke={sounding.penetrates ? 'var(--c-warn)' : 'var(--c-beam)'} strokeWidth={1.5} />
              <circle cx={0} cy={0} r={3} fill={sounding.penetrates ? 'var(--c-warn)' : 'var(--c-beam)'} />
            </g>

            <text x={118} y={230} textAnchor="middle" fontSize={10} fill="var(--c-ink2)" fontFamily="var(--f-mono)">
              垂直测高仪 TX/RX
            </text>
          </svg>

          <div style={{ padding: '8px 10px', borderRadius: 6, background: 'var(--c-sunk)', fontSize: 12, display: 'grid', gap: 4 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between' }}>
              <span>状态</span>
              <strong style={{ color: sounding.penetrates ? 'var(--c-warn)' : 'var(--c-ok)' }}>
                {sounding.penetrates ? '穿透电离层（无回波）' : '在 f_p(h) = f 处全反射'}
              </strong>
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between' }}>
              <span>真实折返高度 h_r</span>
              <strong className="num">{sounding.trueHeightKm !== null ? `${sounding.trueHeightKm.toFixed(1)} km` : '穿透'}</strong>
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between' }}>
              <span>测高仪虚高 h′ = ∫dh/n</span>
              <strong className="num" style={{ color: 'var(--c-beam)' }}>
                {sounding.virtualHeightKm !== null ? `${sounding.virtualHeightKm.toFixed(1)} km` : '∞'}
              </strong>
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between', color: 'var(--c-ink2)' }}>
              <span>虚高 − 真高（减速滞后）</span>
              <strong className="num">
                {sounding.virtualHeightKm !== null && sounding.trueHeightKm !== null
                  ? `+${(sounding.virtualHeightKm - sounding.trueHeightKm).toFixed(1)} km`
                  : '—'}
              </strong>
            </div>
          </div>
        </div>

        {/* Panel 3: Virtual-height Ionogram */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          <div style={{ fontSize: 12, fontWeight: 600, color: 'var(--c-ink2)' }}>
            ③ 虚拟电离图 h′(f){showOX ? '（O 实线 / X 虚线）' : ''}
          </div>
          <svg viewBox="0 0 292 240" style={{ width: '100%', height: 'auto', background: 'var(--c-sunk)', borderRadius: 8, border: '1px solid var(--c-rule)' }} role="img" aria-label="频率对虚高电离图曲线">
            {/* Grid */}
            {[200, 400, 600].map((h) => {
              const y = ionoPaths.mapY(h);
              return (
                <g key={h}>
                  <line x1={38} y1={y} x2={276} y2={y} stroke="var(--c-rule)" strokeDasharray="3 3" />
                  <text x={34} y={y + 3} textAnchor="end" fontSize={9.5} fill="var(--c-ink3)" fontFamily="var(--f-mono)">{h}</text>
                </g>
              );
            })}
            {[2, 4, 6, 8, 10, 12, 14].map((f) => {
              const x = ionoPaths.mapX(f);
              return (
                <g key={f}>
                  <line x1={x} y1={26} x2={x} y2={214} stroke="var(--c-rule)" />
                  <text x={x} y={226} textAnchor="middle" fontSize={9.5} fill="var(--c-ink3)" fontFamily="var(--f-mono)">{f}</text>
                </g>
              );
            })}

            {/* Critical frequency asymptote (hidden in G1 unknown mode until passed) */}
            {profileMode !== 'unknown' && (
              <g>
                <line
                  x1={ionoPaths.mapX(ionogram.foPeakMhz)}
                  y1={26}
                  x2={ionoPaths.mapX(ionogram.foPeakMhz)}
                  y2={214}
                  stroke="var(--c-warn)"
                  strokeWidth={1.1}
                  strokeDasharray="4 3"
                />
                <text
                  x={Math.min(266, ionoPaths.mapX(ionogram.foPeakMhz) + 4)}
                  y={38}
                  fontSize={10}
                  fill="var(--c-warn)"
                  fontFamily="var(--f-mono)"
                >
                  f_o={ionogram.foPeakMhz.toFixed(2)}
                </text>
              </g>
            )}

            {/* O-mode trace */}
            {ionoPaths.oSegs.map((d, i) => (
              <path key={`o-${i}`} d={d} fill="none" stroke="var(--c-beam)" strokeWidth={2.3} />
            ))}
            {/* X-mode trace */}
            {showOX &&
              ionoPaths.xSegs.map((d, i) => (
                <path key={`x-${i}`} d={d} fill="none" stroke="var(--c-phase)" strokeWidth={1.7} strokeDasharray="4 3" />
              ))}

            {/* Current frequency dot */}
            {sounding.virtualHeightKm !== null && sounding.virtualHeightKm <= 700 && (
              <circle
                cx={ionoPaths.mapX(freqMhz)}
                cy={ionoPaths.mapY(sounding.virtualHeightKm)}
                r={4.5}
                fill="var(--c-warn)"
                stroke="var(--c-panel)"
                strokeWidth={1.5}
              />
            )}

            <text x={156} y={238} textAnchor="middle" fontSize={10} fill="var(--c-ink2)" fontFamily="var(--f-mono)">
              探测频率 f (MHz)
            </text>
          </svg>

          {/* Gate G1 interactive prompt when in unknown mode, else reference stats */}
          {profileMode === 'unknown' ? (
            <div style={{ padding: '8px 10px', borderRadius: 6, background: 'color-mix(in srgb, var(--c-beam) 8%, var(--c-panel))', border: '1px solid var(--c-beam)', fontSize: 12, display: 'grid', gap: 6 }}>
              <div style={{ fontWeight: 600, display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                <span>G1 未知层读数提交</span>
                <button
                  type="button"
                  className="ibtn sm ghost"
                  onClick={() => {
                    setUnknownSeed((s) => s + 17);
                    setG1Msg(null);
                    setG1FoInput('');
                    setG1NmInput('');
                  }}
                >
                  <RotateCcw size={11} /> 换一层
                </button>
              </div>
              <div className="row" style={{ gap: 6 }}>
                <input
                  type="number"
                  step="0.05"
                  value={g1FoInput}
                  onChange={(e) => setG1FoInput(e.target.value)}
                  placeholder="f_o (MHz)"
                  style={{ width: 88, height: 28, padding: '0 6px', borderRadius: 5, border: '1px solid var(--c-rule2)', background: 'var(--c-panel)', fontFamily: 'var(--f-mono)', fontSize: 12 }}
                />
                <input
                  type="number"
                  step="0.1"
                  value={g1NmInput}
                  onChange={(e) => setG1NmInput(e.target.value)}
                  placeholder="N_m (×10¹¹)"
                  style={{ width: 96, height: 28, padding: '0 6px', borderRadius: 5, border: '1px solid var(--c-rule2)', background: 'var(--c-panel)', fontFamily: 'var(--f-mono)', fontSize: 12 }}
                />
                <button type="button" className="ibtn sm pri" onClick={checkGate1}>
                  <Sparkles size={12} /> 核对
                </button>
              </div>
              {g1Msg && (
                <div style={{ fontSize: 11.5, color: g1Msg.ok ? 'var(--c-ok)' : 'var(--c-warn)', lineHeight: '17px' }}>
                  {g1Msg.text}
                </div>
              )}
            </div>
          ) : (
            <div style={{ padding: '8px 10px', borderRadius: 6, background: 'var(--c-sunk)', fontSize: 12, display: 'grid', gap: 4 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                <span>临界频率 f_oF_2</span>
                <strong className="num">{ionogram.foPeakMhz.toFixed(2)} MHz</strong>
              </div>
              {showOX && (
                <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                  <span>非常波 f_xF_2（+f_H/2）</span>
                  <strong className="num" style={{ color: 'var(--c-phase)' }}>{ionogram.fxPeakMhz.toFixed(2)} MHz</strong>
                </div>
              )}
              <div style={{ fontSize: 11.5, color: 'var(--c-ink3)' }}>
                提示：切换至“G1 未知层预测”并执行扫频，即可完成本节交互预测。
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
      </MathProse>
  );
});
