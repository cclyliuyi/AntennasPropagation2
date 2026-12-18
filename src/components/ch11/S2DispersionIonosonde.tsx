import { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Play, Pause, RotateCcw, Sparkles } from 'lucide-react';
import {
  ChapmanLayerParams,
  C_LIGHT,
  SINGLE_F2_LAYER,
  electronDensityFromFpMhz,
  generateIonogram,
  plasmaDispersion,
  plasmaFreqMhz, profileNe,
  verticalSounding,
} from '../../kernel/propIono/index.ts';
import { useElementVisible } from '../../hooks/useElementVisible.ts';
import { MathProse } from '../RichText.tsx';

import { G1_START_MHZ, groupPath, unknownLayerFromSeed, verticalProbe } from './shortwave.ts';
import './shortwave.css';

interface S2DispersionIonosondeProps {
  globalLayers: ChapmanLayerParams[];
  globalChiDeg: number;
  followRevision?: number;
  externalPreset?: { freqMhz?: number; profileMode?: 'singleF2' | 'global' | 'unknown'; seq?: number } | null;
  onGate1Pass?: (foFound: number, nmFound: number) => void;
}

export const S2DispersionIonosonde = memo(function S2DispersionIonosonde({
  globalLayers,
  globalChiDeg, followRevision,
  externalPreset,
  onGate1Pass,
}: S2DispersionIonosondeProps) {
  const [freqMhz, setFreqMhz] = useState(7.0);
  const [profileMode, setProfileMode] = useState<'singleF2' | 'global' | 'unknown'>('global');
  const [probe, setProbe] = useState<number | 'turn' | 'peak'>(200);
  const [paused, setPaused] = useState(() =>
    typeof window !== 'undefined' && !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches);
  const lastFollow = useRef(followRevision);
  useEffect(() => {
    if (lastFollow.current === followRevision) return;
    lastFollow.current = followRevision;
    setProfileMode('global');
    setSweeping(false);
  }, [followRevision]);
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
  const chooseFreq = useCallback((f: number) => {
    setSweeping(false);
    sweepFreqRef.current = f;
    setFreqMhz(f);
  }, []);
  const startUnknown = useCallback(() => {
    setProfileMode('unknown');
    setShowOX(false);
    setProbe(200);
    chooseFreq(G1_START_MHZ);
  }, [chooseFreq]);
  const packetPhaseRef = useRef(0.28);

  useEffect(() => {
    if (!sweeping) {
      sweepFreqRef.current = freqMhz;
    }
  }, [freqMhz, sweeping]);

  useEffect(() => {
    if (!externalPreset) return;
    if (externalPreset.profileMode === 'unknown') {
      startUnknown();
      return;
    }
    setSweeping(false);
    if (externalPreset.profileMode) setProfileMode(externalPreset.profileMode);
    if (externalPreset.profileMode === 'singleF2') setProbe('peak');
    if (externalPreset.freqMhz !== undefined) {
      sweepFreqRef.current = externalPreset.freqMhz;
      setFreqMhz(externalPreset.freqMhz);
    }
  }, [externalPreset, startUnknown]);

  // Sweep frequency smoothly up to 17.0 MHz (paused when offscreen)
  useEffect(() => {
    if (!sweeping || !visible) return;
    if (sweepFreqRef.current >= 16.95) {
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
      if (sweepFreqRef.current >= 17.0) {
        sweepFreqRef.current = 17.0;
        setFreqMhz(17.0);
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

  const unknownLayer = useMemo(() => unknownLayerFromSeed(unknownSeed), [unknownSeed]);

  const activeLayers =
    profileMode === 'singleF2'
      ? SINGLE_F2_LAYER
      : profileMode === 'unknown'
        ? unknownLayer
        : globalLayers;
  const activeChi = profileMode === 'global' ? globalChiDeg : 0;

  const ionogram = useMemo(
    () => generateIonogram(activeLayers, activeChi, 1.0, 17.0, 160, showOX ? 50 : 0),
    [activeLayers, activeChi, showOX],
  );

  const sounding = useMemo(
    () => verticalSounding(freqMhz, activeLayers, activeChi, showOX ? 50 : 0),
    [freqMhz, activeLayers, activeChi, showOX],
  );

  const profile = useMemo(() => {
    let peak = 0, fpMax = 0;
    const samples = Array.from({ length: 651 }, (_, h) => {
      const fp = plasmaFreqMhz(profileNe(activeLayers, h, activeChi));
      if (fp > fpMax) { peak = h; fpMax = fp; }
      return fp;
    });
    return { samples, peak };
  }, [activeLayers, activeChi]);
  const hProbe = probe === 'turn' ? sounding.trueHeightKm ?? profile.peak : probe === 'peak' ? profile.peak : probe;
  const local = verticalProbe(activeLayers, activeChi, sounding, hProbe);
  const disp = local.disp;
  const ceiling = Math.max(650, Math.ceil(((sounding.virtualHeightKm ?? 0) + 25) / 50) * 50);
  const yOf = (h:number) => 216 - h * 178 / ceiling;
  const xOf = (f:number) => 40 + Math.min(17, f) * 13.5;
  const profilePath = useMemo(() => profile.samples.map((f,h) =>
    h <= ceiling && h % 2 === 0 ? (h ? 'L' : 'M') + xOf(f).toFixed(2) + ',' + yOf(h).toFixed(2) : ''
  ).join(' '), [profile, ceiling]);
  const travel = useMemo(() => groupPath(activeLayers, activeChi, sounding, 650), [activeLayers, activeChi, sounding]);
  const selectHeight = (e: React.PointerEvent<SVGSVGElement>) => {
    const mat = e.currentTarget.getScreenCTM();
    if (!mat) return;
    const y = new DOMPoint(e.clientX,e.clientY).matrixTransform(mat.inverse()).y;
    setProbe(Math.min(650,Math.max(0, Math.round((216-y) * ceiling / 178))));
  };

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
    const curRatio = local.fp > 0 ? freqMhz / local.fp : Infinity;
    return {
      nPath: `M${nPts.join(' L')}`,
      vpPath: `M${vpPts.join(' L')}`,
      curX: mapX(Math.min(4.0, Math.max(0.05, curRatio))),
      curRatio,
      cutoffX: mapX(1.0),
      mapY,
    };
  }, [freqMhz, local.fp]);

  // Build ionogram O & X SVG traces up to current freqMhz (or full if not sweeping)
  const ionoPaths = useMemo(() => {
    const mapX = (f: number) => 38 + ((f - 1) / 16) * 238;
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
  useEffect(() => {
    const updateDom = () => {
      const phase = packetPhaseRef.current;
      const u = sounding.penetrates ? phase : 1 - Math.abs(1 - phase * 2);
      const py = yOf(travel.heightAt(u));
      packetGroupRef.current?.setAttribute('transform', 'translate(' + xOf(freqMhz) + ', ' + py + ')');
    };

    updateDom();
    if (paused || !visible) return;
    let raf = 0;
    let last = performance.now();
    const tick = (now: number) => {
      const dt = Math.min(0.05, Math.max(0, (now - last) / 1000));
      last = now;
      packetPhaseRef.current = (packetPhaseRef.current + dt * 220 / travel.path / (sounding.penetrates ? 1 : 2)) % 1;
      updateDom();
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [visible, sounding, paused, travel, ceiling, freqMhz]);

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
        text: `已达标！真实 f_o = ${trueFo.toFixed(2)} MHz，N_m = ${trueNm11.toFixed(2)} × 10¹¹ m⁻³。把临频换成 Hz，再平方除以 80.62，即得峰值电子密度（m⁻³）。`,
      });
      onGate1Pass?.(trueFo, trueNm11 * 1e11);
    } else {
      setG1Msg({
        ok: false,
        text: `再核对一下。${!foOk ? '读实线最后一次上翘后消失的频率，允许误差 0.2 MHz。' : ''}${!nmOk ? '先把临频换成 Hz，平方后除以 80.62。按 10¹¹ m⁻³ 为一单位填入，允许误差 6%。' : ''}`,
      });
    }
  };

  return (
    <MathProse>
    <div ref={rootRef} className="sbx sw-lab" id="sandbox-S2">
      <div className="sbx-h">
        <span className="tag-badge">S2 · 测高仪为什么把电离层量高了？</span>
        <span style={{ flex: 1 }} />
        <div className="seg">
          <button type="button" aria-pressed={profileMode === 'singleF2'} onClick={() => setProfileMode('singleF2')}>
            单层 F2（G-04）
          </button>
          <button type="button" aria-pressed={profileMode === 'global'} onClick={() => setProfileMode('global')}>
            全局剖面
          </button>
          <button type="button" aria-pressed={profileMode === 'unknown'} onClick={startUnknown}>
            G1 未知层挑战
          </button>
        </div>
      </div>

      <div className="sw-actions">
        <strong>只改探测频率，回波还在吗？</strong>
        {[7,12].map(f => <button key={f} type="button" aria-pressed={freqMhz === f} onClick={() => chooseFreq(f)}>{f} MHz</button>)}
        <button type="button" onClick={() => {
          chooseFreq(7); setProfileMode('global'); setProbe(200); setShowOX(false);
          packetPhaseRef.current = .28;
          setPaused(!!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches);
        }}>复位</button>
      </div>
      <div style={{ padding: '10px 14px', borderBottom: '1px solid var(--c-rule)', display: 'flex', alignItems: 'center', gap: 14, flexWrap: 'wrap' }}>
        <label className="sl" style={{ flex: 1, minWidth: 220 }}>
          <span className="lb">
            <span>探测频率 f</span>
            <b className="num">{freqMhz.toFixed(2)} MHz</b>
          </span>
          <input
            type="range"
            min={1.0}
            max={17.0}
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
              if (!sweeping && freqMhz >= 16.9) { sweepFreqRef.current = 1; setFreqMhz(1); }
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

      <div className="sw-probe">
        <label>探针高度 {hProbe.toFixed(1)} km
          <input aria-label="垂直探针高度" type="range" min={0} max={650} step={1} value={Math.round(hProbe)} onChange={e => setProbe(+e.target.value)} />
        </label>
        <div>
          <button className="ibtn" type="button" disabled={sounding.penetrates} onClick={() => setProbe('turn')}>折返点</button>
          {profileMode !== 'unknown' && <button className="ibtn" type="button" onClick={() => setProbe('peak')}>密度峰</button>}
          <button className="ibtn" type="button" onClick={() => setPaused(p => !p)}>{paused ? '继续波包' : '暂停波包'}</button>
          {profileMode !== 'unknown' && <span>当地电子密度 {(local.ne / 1e11).toFixed(2)} × 10¹¹ m⁻³</span>}
        </div>
      </div>
      <div className="sw-result">
        <strong>{sounding.penetrates ? '垂直穿透，无回波，无虚高读数。' : '折返于 ' + sounding.trueHeightKm?.toFixed(1) + ' km，往返 ' + sounding.groupDelayMs?.toFixed(3) + ' ms，虚高 ' + sounding.virtualHeightKm?.toFixed(1) + ' km。'}</strong>
        {!sounding.penetrates && sounding.trueHeightKm != null && sounding.groupDelayMs != null && profileMode !== 'unknown' &&
          <span> 按同一真高算，若全程以光速传播，往返只需 {(2e6 * sounding.trueHeightKm / C_LIGHT).toFixed(3)} ms，比这次回波计时少 {(sounding.groupDelayMs - 2e6 * sounding.trueHeightKm / C_LIGHT).toFixed(3)} ms。</span>}
        {profileMode === 'unknown' ? ' 从 4 MHz 向上扫频，读右图实线最后一次出现的频率，估计临频。' :
          local.turnsHere ? ' 当地等离子体频率刚好等于探测频率。波包在这里转向，虚高由整段飞行时间折算。' :
          local.beyond ? ' 探针已越过第一处折返点。从地面发出的这束波到不了这里，读数只描述当地介质。' :
          ' 此处等离子体频率为 ' + local.fp.toFixed(2) + ' MHz，包络速度约为光速的 ' + (disp.vgOverC*100).toFixed(1) + '%。拖动图中橙线，再看群速。'}
      </div>
      {/* Three-panel stage */}
      <div className="ch11-s2-grid" style={{ padding: 14 }}>
        {/* Panel 1: Dispersion curves n, vp/c, vg/c (IRON RULE #4) */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          <div style={{ fontSize: 12, fontWeight: 600, color: 'var(--c-ink2)' }}>
            当地色散关系{dispPaths.curRatio > 4 && '（频率比超出右界）'}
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
              f &lt; fₚ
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
            <text x={210} y={dispPaths.mapY(1.22)} fontSize={10} fill="var(--c-phase)" fontFamily="var(--f-mono)">vₚ / c &gt; 1</text>
            <text x={182} y={dispPaths.mapY(0.66)} fontSize={10} fill="var(--c-beam)" fontFamily="var(--f-mono)">n = 群速 / c</text>
            <text x={155} y={232} textAnchor="middle" fontSize={10.5} fill="var(--c-ink2)" fontFamily="var(--f-mono)">f / fₚ</text>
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
                {local.turnsHere ? '0' : disp.cutoff ? '虚数，模为 ' + disp.imagN.toFixed(2) : disp.n.toFixed(4)}
              </strong>
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between' }}>
              <span>相速 v_p / c（等相位面）</span>
              <strong className="num" style={{ color: 'var(--c-phase)' }}>
                {disp.cutoff ? '—' : disp.vpOverC.toFixed(4)}
              </strong>
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between' }}>
              <span>群速 v_g / c（能量与信息）</span>
              <strong className="num" style={{ color: 'var(--c-beam)' }}>
                {local.turnsHere ? '趋于 0' : disp.cutoff ? '—' : disp.vgOverC.toFixed(4)}
              </strong>
            </div>
            <div style={{ borderTop: '1px solid var(--c-rule)', paddingTop: 4, fontSize: 11.5, color: 'var(--c-ink2)' }}>
              {local.turnsHere ? '转向处群速趋于零，不能把相速当成信息速度。' : disp.cutoff ? '截止区内没有传播的行波，不能套用相速与群速的乘积。' :
                <>传播区内 <strong>vₚ · vɡ = c²</strong>。等相位面可以跑在前面，信息跟随包络。</>}
            </div>
          </div>
        </div>

        {/* Panel 2: Vertical Sounding Wave-Packet Bounce */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          <div style={{ fontSize: 12, fontWeight: 600, color: 'var(--c-ink2)' }}>
            垂直探测 · 拖动橙线取样
          </div>
          <svg className="sw-plot" viewBox="0 0 292 240" role="img" aria-label="等离子体频率随高度变化和垂直测高波包" style={{width:'100%',background:'var(--c-sunk)',borderRadius:8}}
            onPointerDown={e => {e.currentTarget.setPointerCapture(e.pointerId); selectHeight(e);}}
            onPointerMove={e => { if (e.currentTarget.hasPointerCapture(e.pointerId)) selectHeight(e); }}>
            <g fontSize="11" fill="var(--c-ink2)">
              <text x="6" y="16">高度 km</text>
              <text x="284" y="16" textAnchor="end" fill="var(--c-phase)">当地等离子体频率</text>
              {Array.from({length: 1 + Math.floor(ceiling / 100)}, (_,i) => i*100).map(h =>
                <g key={h}>
                  <line x1="40" x2="274" y1={yOf(h)} y2={yOf(h)} stroke="var(--c-rule2)" strokeDasharray="3 3" />
                  <text x="34" y={yOf(h)+3} textAnchor="end">{h}</text>
                </g>)}
              {[0,4,8,12,16].map(f => <text x={xOf(f)} y="232" key={f} textAnchor="middle">{f}</text>)}
              <text x="290" y="219" textAnchor="end" fontSize="9">MHz</text>
            </g>
            {profileMode !== 'unknown' && <path d={profilePath} fill="none" stroke="var(--c-phase)" strokeWidth="2.5" />}
            <line x1={xOf(freqMhz)} x2={xOf(freqMhz)} y1="216" y2={yOf(sounding.trueHeightKm ?? ceiling)} stroke="var(--c-beam)" strokeWidth="2.3" strokeDasharray={sounding.penetrates ? '5 3' : undefined}/>
            {sounding.trueHeightKm !== null && sounding.virtualHeightKm !== null &&
              <g fontSize="11">
                <line x1="40" x2="275" y1={yOf(sounding.virtualHeightKm)} y2={yOf(sounding.virtualHeightKm)} stroke="var(--c-beam)" strokeDasharray="4 3" />
                <text x="276" y={yOf(sounding.virtualHeightKm)-5} textAnchor="end" fill="var(--c-beam)">虚高 {sounding.virtualHeightKm.toFixed(1)}</text>
                <circle cx={xOf(freqMhz)} cy={yOf(sounding.trueHeightKm)} r="4" fill="var(--c-beam)" />
                <text x="276" y={yOf(sounding.trueHeightKm)+14} textAnchor="end" fill="var(--c-ink)">真高 {sounding.trueHeightKm.toFixed(1)}</text>
              </g>}
            <g ref={packetGroupRef} transform="translate(40, 216)">
              <ellipse rx="11" ry="6" fill="var(--c-beam)" fillOpacity=".22" stroke="var(--c-beam)" />
              <circle r="3" fill="var(--c-beam)"/>
            </g>
            <line x1="40" x2={Math.max(208,xOf(local.fp))} y1={yOf(hProbe)} y2={yOf(hProbe)} stroke="var(--c-geom)" strokeWidth="1.6" />
            {profileMode !== 'unknown' && <circle cx={xOf(local.fp)} cy={yOf(hProbe)} r="5" fill="var(--c-geom)" stroke="white" />}
          </svg>

          <div style={{ padding: '8px 10px', borderRadius: 6, background: 'var(--c-sunk)', fontSize: 12, display: 'grid', gap: 4 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between' }}>
              <span>状态</span>
              <strong style={{ color: sounding.penetrates ? 'var(--c-warn)' : 'var(--c-ok)' }}>
                {sounding.penetrates ? '穿透（无回波）' : '在 f_p(h) = f 处全反射'}
              </strong>
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between' }}>
              <span>真实折返高度 h_r</span>
              <strong className="num">{sounding.trueHeightKm !== null ? `${sounding.trueHeightKm.toFixed(1)} km` : '穿透'}</strong>
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between' }}>
              <span>测高仪虚高 h′ = ∫dh/n</span>
              <strong className="num" style={{ color: 'var(--c-beam)' }}>
                {sounding.virtualHeightKm !== null ? `${sounding.virtualHeightKm.toFixed(1)} km` : '无回波'}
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
            虚拟电离图 h′(f){showOX ? '（O 实线 / X 虚线）' : ''}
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
            {[2, 4, 6, 8, 10, 12, 14, 16].map((f) => {
              const x = ionoPaths.mapX(f);
              return (
                <g key={f}>
                  <line x1={x} y1={26} x2={x} y2={214} stroke="var(--c-rule)" />
                  <text x={x} y={226} textAnchor="middle" fontSize={9.5} fill="var(--c-ink3)" fontFamily="var(--f-mono)">{f}</text>
                </g>
              );
            })}

            {/* Critical frequency asymptote (hidden in G1 unknown mode until passed) */}
            {profileMode !== 'unknown' && ionogram.foPeakMhz >= 1 && (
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
                  x={Math.min(213, ionoPaths.mapX(ionogram.foPeakMhz) + 4)}
                  y={38}
                  fontSize={10}
                  fill="var(--c-warn)"
                  fontFamily="var(--f-mono)"
                >
                  临频 {ionogram.foPeakMhz.toFixed(2)}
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
                    startUnknown();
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
                  aria-label="估测临界频率 MHz" placeholder="临频 MHz"
                  style={{ width: 88, height: 28, padding: '0 6px', borderRadius: 5, border: '1px solid var(--c-rule2)', background: 'var(--c-panel)', fontFamily: 'var(--f-mono)', fontSize: 12 }}
                />
                <input
                  type="number"
                  step="0.1"
                  value={g1NmInput}
                  onChange={(e) => setG1NmInput(e.target.value)}
                  aria-label="峰值密度（十的十一次方每立方米）" placeholder="峰值 ×10¹¹"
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
                <span>整层垂直临频</span>
                <strong className="num">{ionogram.foPeakMhz.toFixed(2)} MHz</strong>
              </div>
              {showOX && (
                <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                  <span>非常波临频（近似）</span>
                  <strong className="num" style={{ color: 'var(--c-phase)' }}>{ionogram.fxPeakMhz.toFixed(2)} MHz</strong>
                </div>
              )}
              <div style={{ fontSize: 11.5, color: 'var(--c-ink3)' }}>
                选“G1 未知层挑战”，从电离图反推峰值密度。
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
      </MathProse>
  );
});
