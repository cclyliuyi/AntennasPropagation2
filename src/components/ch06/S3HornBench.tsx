import { useMemo } from 'react';
import {
  WAVEGUIDE_PRESETS,
  WaveguidePreset,
  analyzePyramidalHorn,
  optimumHornDesign,
  hornPatterns,
  openWaveguideDirectivityDbi,
  HornAnalysis,
} from '../../kernel/index.ts';
import { MathProse } from '../RichText.tsx';
import { HardwareSpecimenStrip } from '../HardwareSpecimenStrip.tsx';
import { SANDBOX_HARDWARE } from '../../data/hardwareRealismCatalog.ts';

export type HornMode = 'free' | 'optimum' | 'sweep';
export type HornType = 'pyramidal' | 'e-sectoral' | 'h-sectoral';

export interface S3HornState {
  mode: HornMode;
  waveguide: WaveguidePreset['id'];
  freqGhz: number;
  hornType: HornType;
  planeView: 'E' | 'H';
  a1Mm: number;
  b1Mm: number;
  pMm: number;
  targetGainDbi: number;
  compareExactSpherical: boolean; // A3 toggle
}

interface S3HornBenchProps {
  state: S3HornState;
  onChange: (next: Partial<S3HornState>) => void;
}

export function S3HornBench({ state, onChange }: S3HornBenchProps) {
  const wg = WAVEGUIDE_PRESETS[state.waveguide];

  // Effective geometry depending on mode and hornType
  const effectiveDims = useMemo(() => {
    if (state.mode === 'optimum') {
      const opt = optimumHornDesign(state.targetGainDbi, wg.aMm, wg.bMm, state.freqGhz);
      return {
        a1Mm: opt.a1Mm,
        b1Mm: opt.b1Mm,
        pMm: opt.pMm,
        chi: opt.chi,
        peMm: opt.peMm,
        phMm: opt.phMm,
      };
    }
    if (state.mode === 'sweep') {
      // G2 sweep mode: lock p (default 156.5 mm), couple a1 = 1.288 * b1
      const b1 = Math.max(wg.bMm + 2, state.b1Mm);
      const a1 = Math.max(wg.aMm + 2, 1.288 * b1);
      return { a1Mm: a1, b1Mm: b1, pMm: state.pMm, chi: null, peMm: null, phMm: null };
    }
    const a1 = state.hornType === 'e-sectoral' ? wg.aMm + 0.05 : Math.max(wg.aMm + 1, state.a1Mm);
    const b1 = state.hornType === 'h-sectoral' ? wg.bMm + 0.05 : Math.max(wg.bMm + 1, state.b1Mm);
    return { a1Mm: a1, b1Mm: b1, pMm: state.pMm, chi: null, peMm: null, phMm: null };
  }, [state.mode, state.targetGainDbi, state.hornType, state.a1Mm, state.b1Mm, state.pMm, state.freqGhz, wg.aMm, wg.bMm]);

  const analysis: HornAnalysis = useMemo(
    () =>
      analyzePyramidalHorn(
        wg.aMm,
        wg.bMm,
        effectiveDims.a1Mm,
        effectiveDims.b1Mm,
        effectiveDims.pMm,
        state.freqGhz,
      ),
    [wg.aMm, wg.bMm, effectiveDims.a1Mm, effectiveDims.b1Mm, effectiveDims.pMm, state.freqGhz],
  );

  const openWgDbi = useMemo(
    () => openWaveguideDirectivityDbi(wg.aMm, wg.bMm, state.freqGhz),
    [wg.aMm, wg.bMm, state.freqGhz],
  );

  const patternsQuad = useMemo(() => hornPatterns(analysis, 241, false), [analysis]);
  const patternsSph = useMemo(
    () => (state.compareExactSpherical ? hornPatterns(analysis, 241, true) : null),
    [analysis, state.compareExactSpherical],
  );

  // Sweep curve for fixed axial length pMm (coupled a1 = 1.288 * b1) — powers G2 & M3 disproof
  const sweepData = useMemo(() => {
    const pts: Array<{ b1: number; exactDbi: number; areaDbi: number; s: number }> = [];
    const bMin = Math.max(20, wg.bMm + 6);
    const bMax = Math.max(220, effectiveDims.b1Mm + 20);
    const nPts = 64;
    let peak = { b1: bMin, exactDbi: -99, areaDbi: 0, s: 0 };
    for (let i = 0; i < nPts; i++) {
      const b1 = bMin + ((bMax - bMin) * i) / (nPts - 1);
      const a1 = Math.max(wg.aMm + 1, 1.288 * b1);
      const res = analyzePyramidalHorn(wg.aMm, wg.bMm, a1, b1, effectiveDims.pMm, state.freqGhz);
      const pt = { b1, exactDbi: res.gainExactDbi, areaDbi: res.areaLimitDbi, s: res.sSlant };
      pts.push(pt);
      if (res.gainExactDbi > peak.exactDbi) peak = pt;
    }
    return { pts, peak, bMin, bMax };
  }, [wg.aMm, wg.bMm, effectiveDims.pMm, effectiveDims.b1Mm, state.freqGhz]);

  // SVG Horn cross-section geometry (with spherical wavefront & --c-phase crescent gap!)
  const crossSection = useMemo(() => {
    const isE = state.planeView === 'E';
    const w0 = isE ? wg.bMm : wg.aMm;
    const w1 = isE ? effectiveDims.b1Mm : effectiveDims.a1Mm;
    const rho = isE ? analysis.rho1Mm : analysis.rho2Mm;
    const p = effectiveDims.pMm;
    const phaseErr = isE ? analysis.sSlant : analysis.tSlant;
    const optTarget = isE ? 0.25 : 0.375;

    // Map physical coords (z in [-wgStub, p], y in [-w1/2, w1/2]) into SVG (320 x 210)
    const wgStub = Math.max(18, p * 0.22);
    const totalZ = wgStub + p;
    const scaleZ = 215 / Math.max(totalZ, 40);
    const scaleY = 148 / Math.max(w1 * 1.12, 36);
    const scale = Math.min(scaleZ, scaleY);

    const zStart = 32;
    const zThroat = zStart + wgStub * scale;
    const zMouth = zThroat + p * scale;
    const cy = 104;
    const hw0 = 0.5 * w0 * scale;
    const hw1 = 0.5 * w1 * scale;

    // Virtual apex at zApex = zMouth - rho * scale
    // Spherical wavefront tangent to mouth center (zMouth, cy) has radius R_px = rho * scale:
    // z_wf(y) = zApex + sqrt(R_px^2 - (y - cy)^2)
    // Note: visually exaggerate tiny sag slightly? NO — keep exact physical geometry, and if sag < 1.5px still highlight edge arc!
    const Rpx = Math.max(hw1 + 2, rho * scale);
    const zApex = zMouth - Rpx;
    const nArc = 32;
    const arcPts: Array<[number, number]> = [];
    for (let i = 0; i <= nArc; i++) {
      const yOff = -hw1 + (2 * hw1 * i) / nArc;
      const zWf = zApex + Math.sqrt(Math.max(0, Rpx * Rpx - yOff * yOff));
      arcPts.push([zWf, cy + yOff]);
    }
    const wfPath = arcPts
      .map(([z, y], idx) => `${idx === 0 ? 'M' : 'L'}${z.toFixed(1)},${y.toFixed(1)}`)
      .join(' ');
    // Crescent fill between spherical wavefront and flat aperture line z = zMouth
    const crescentPath = `${wfPath} L${zMouth.toFixed(1)},${(cy + hw1).toFixed(1)} L${zMouth.toFixed(1)},${(cy - hw1).toFixed(1)} Z`;
    const sagPx = zMouth - arcPts[0][0];

    return {
      isE,
      w0,
      w1,
      p,
      phaseErr,
      optTarget,
      zStart,
      zThroat,
      zMouth,
      cy,
      hw0,
      hw1,
      wfPath,
      crescentPath,
      sagPx,
    };
  }, [state.planeView, wg.aMm, wg.bMm, effectiveDims, analysis]);

  // Pattern SVG helper
  const patW = 360;
  const patH = 210;
  const padL = 38;
  const padR = 14;
  const padT = 16;
  const padB = 28;
  const plotW = patW - padL - padR;
  const plotH = patH - padT - padB;
  const mapAng = (deg: number) => padL + ((deg + 90) / 180) * plotW;
  const mapDb = (db: number) => padT + ((0 - Math.max(-40, Math.min(0, db))) / 40) * plotH;

  const makePatPath = (angles: number[], dbs: number[]) =>
    angles
      .map((ang, i) => `${i === 0 ? 'M' : 'L'}${mapAng(ang).toFixed(1)},${mapDb(dbs[i]).toFixed(1)}`)
      .join(' ');

  const eQuadPath = useMemo(() => makePatPath(patternsQuad.anglesDeg, patternsQuad.eDb), [patternsQuad]);
  const hQuadPath = useMemo(() => makePatPath(patternsQuad.anglesDeg, patternsQuad.hDb), [patternsQuad]);
  const eSphPath = useMemo(
    () => (patternsSph ? makePatPath(patternsSph.anglesDeg, patternsSph.eDb) : ''),
    [patternsSph],
  );
  const hSphPath = useMemo(
    () => (patternsSph ? makePatPath(patternsSph.anglesDeg, patternsSph.hDb) : ''),
    [patternsSph],
  );

  // Sweep chart SVG helper
  const swMinDb = 10;
  const swMaxDb = 30;
  const mapSwX = (b1: number) =>
    padL + ((b1 - sweepData.bMin) / Math.max(1, sweepData.bMax - sweepData.bMin)) * plotW;
  const mapSwY = (db: number) =>
    padT + ((swMaxDb - Math.max(swMinDb, Math.min(swMaxDb, db))) / (swMaxDb - swMinDb)) * plotH;

  const sweepExactPath = useMemo(
    () =>
      sweepData.pts
        .map((pt, i) => `${i === 0 ? 'M' : 'L'}${mapSwX(pt.b1).toFixed(1)},${mapSwY(pt.exactDbi).toFixed(1)}`)
        .join(' '),
    [sweepData],
  );
  const sweepAreaPath = useMemo(
    () =>
      sweepData.pts
        .map((pt, i) => `${i === 0 ? 'M' : 'L'}${mapSwX(pt.b1).toFixed(1)},${mapSwY(pt.areaDbi).toFixed(1)}`)
        .join(' '),
    [sweepData],
  );

  const handleWaveguide = (id: WaveguidePreset['id']) => {
    const nextWg = WAVEGUIDE_PRESETS[id];
    const opt = optimumHornDesign(20, nextWg.aMm, nextWg.bMm, nextWg.defaultFreqGhz);
    onChange({
      waveguide: id,
      freqGhz: nextWg.defaultFreqGhz,
      a1Mm: Number(opt.a1Mm.toFixed(1)),
      b1Mm: Number(opt.b1Mm.toFixed(1)),
      pMm: Number(opt.pMm.toFixed(1)),
    });
  };

  return (
    <MathProse>
    <div className="sb" id="sb-S3">
      <div className="sb-head">
        <span className="sb-id">S3</span>
        <span className="sb-title">固定轴长时，喇叭口开多大？</span>
        <span className="sp" />
        <div className="seg" role="tablist" aria-label="喇叭设计台模式">
          <button
            type="button"
            className={state.mode === 'free' ? 'on' : ''}
            onClick={() => onChange({ mode: 'free' })}
          >
            自由调参
          </button>
          <button
            type="button"
            className={state.mode === 'optimum' ? 'on' : ''}
            onClick={() => onChange({ mode: 'optimum' })}
          >
            给定增益求最佳设计
          </button>
          <button
            type="button"
            className={state.mode === 'sweep' ? 'on' : ''}
            onClick={() =>
              onChange({
                mode: 'sweep',
                waveguide: 'WR-90',
                freqGhz: 10,
                hornType: 'pyramidal', planeView:'E', compareExactSpherical:false,
                pMm: 156.5, a1Mm:180.32, b1Mm:140, targetGainDbi:20,
              })
            }
          >
            固定长度扫口径 (G2)
          </button>
        </div>
      </div>

      {state.mode === 'sweep' && <div className="ap6-actions" style={{padding:'10px 14px'}}>
        <span>固定轴长，宽度随高度按 1.288 倍联动。</span>
        {[140,104,100,80].map(b => <button key={b} type="button" aria-pressed={effectiveDims.b1Mm===b}
          onClick={()=>onChange({ b1Mm:b, a1Mm:1.288*b })}>{b} mm</button>)}
        <small aria-live="polite">
          试装限高 100 mm，{effectiveDims.b1Mm <= 100 ? '可装下' : '超高 ' + Number((effectiveDims.b1Mm - 100).toFixed(1)) + ' mm'}。
          无耗增益 {analysis.gainExactDbi.toFixed(2)} dBi，较 19.7 dBi {analysis.gainExactDbi >= 19.7 ? '多' : '少'} {Math.abs(analysis.gainExactDbi - 19.7).toFixed(2)} dB。
        </small>
      </div>}
      <HardwareSpecimenStrip
        specimen={SANDBOX_HARDWARE.S3HornBench}
        variant="sandbox"
        liveStatus={`标准波导 ${state.waveguide} · 频率 ${state.freqGhz.toFixed(1)} GHz · 口径 ${effectiveDims.a1Mm.toFixed(1)}×${effectiveDims.b1Mm.toFixed(1)} mm · 轴长 p = ${effectiveDims.pMm.toFixed(1)} mm`}
      />

      {/* Mode / Waveguide / Quick Preset Bar */}
      <div className="ctrl" style={{ borderBottom: '1px solid var(--c-rule)', background: 'var(--c-paper)' }}>
        <div className="row" style={{ gap: 6 }}>
          <span className="num" style={{ fontSize: 11.5, color: 'var(--c-ink3)' }}>波导</span>
          {(Object.keys(WAVEGUIDE_PRESETS) as WaveguidePreset['id'][]).map((id) => (
            <button
              key={id}
              type="button"
              className={`ibtn sm${state.waveguide === id ? ' pri' : ''}`}
              onClick={() => handleWaveguide(id)}
            >
              {id}
            </button>
          ))}
        </div>

        <span className="sp" />

        {state.mode === 'free' && (
          <div className="seg" aria-label="喇叭类型">
            <button
              type="button"
              className={state.hornType === 'pyramidal' ? 'on' : ''}
              onClick={() => onChange({ hornType: 'pyramidal' })}
            >
              角锥
            </button>
            <button
              type="button"
              className={state.hornType === 'e-sectoral' ? 'on' : ''}
              onClick={() => onChange({ hornType: 'e-sectoral', planeView: 'E' })}
            >
              E 面扇形
            </button>
            <button
              type="button"
              className={state.hornType === 'h-sectoral' ? 'on' : ''}
              onClick={() => onChange({ hornType: 'h-sectoral', planeView: 'H' })}
            >
              H 面扇形
            </button>
          </div>
        )}

        <button
          type="button"
          className="ibtn sm"
          onClick={() =>
            onChange({
              mode: 'optimum',
              waveguide: 'WR-90',
              freqGhz: 10,
              targetGainDbi: 20,
              hornType: 'pyramidal',
            })
          }
        >
          10 GHz · 20 dBi 标准增益喇叭
        </button>
      </div>

      {/* Main 3-Column Instrument Grid */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(min(290px,100%), 1fr))',
          gap: 12,
          padding: 14,
        }}
      >
        {/* Left: Horn Cross-Section with Spherical Wavefront & Crescent Gap */}
        <div
          style={{
            border: '1px solid var(--c-rule)',
            borderRadius: 6,
            background: 'var(--c-paper)',
            padding: '10px 10px 8px',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 6 }}>
            <span style={{ fontSize: 12, fontWeight: 500, color: 'var(--c-ink)' }}>
              喇叭剖面与口面二次相位差月牙
            </span>
            <div className="seg">
              <button
                type="button"
                className={state.planeView === 'E' ? 'on' : ''}
                onClick={() => onChange({ planeView: 'E' })}
              >
                E 面 (s)
              </button>
              <button
                type="button"
                className={state.planeView === 'H' ? 'on' : ''}
                onClick={() => onChange({ planeView: 'H' })}
              >
                H 面 (t)
              </button>
            </div>
          </div>

          <svg viewBox="0 0 320 210" style={{ width: '100%', height: 'auto', display: 'block' }}>
            {/* Center axis */}
            <line
              x1={16}
              y1={crossSection.cy}
              x2={304}
              y2={crossSection.cy}
              stroke="var(--c-rule2)"
              strokeDasharray="4 4"
            />
            {/* Waveguide + flared horn interior fill */}
            <polygon
              points={`${crossSection.zStart},${crossSection.cy - crossSection.hw0} ${crossSection.zThroat},${crossSection.cy - crossSection.hw0} ${crossSection.zMouth},${crossSection.cy - crossSection.hw1} ${crossSection.zMouth},${crossSection.cy + crossSection.hw1} ${crossSection.zThroat},${crossSection.cy + crossSection.hw0} ${crossSection.zStart},${crossSection.cy + crossSection.hw0}`}
              fill="color-mix(in srgb, var(--c-geom) 8%, transparent)"
            />
            {/* Phase-error crescent gap filled in --c-phase (Spec §4 Visual Red Line #2) */}
            <path
              d={crossSection.crescentPath}
              fill="color-mix(in srgb, var(--c-phase) 32%, transparent)"
              stroke="var(--c-phase)"
              strokeWidth={1.6}
            />
            {/* Flat aperture reference line */}
            <line
              x1={crossSection.zMouth}
              y1={crossSection.cy - crossSection.hw1 - 6}
              x2={crossSection.zMouth}
              y2={crossSection.cy + crossSection.hw1 + 6}
              stroke="var(--c-ink3)"
              strokeDasharray="3 2"
              strokeWidth={1.1}
            />
            {/* Metal walls */}
            <polyline
              points={`${crossSection.zStart},${crossSection.cy - crossSection.hw0} ${crossSection.zThroat},${crossSection.cy - crossSection.hw0} ${crossSection.zMouth},${crossSection.cy - crossSection.hw1}`}
              fill="none"
              stroke="var(--c-ink)"
              strokeWidth={2.2}
            />
            <polyline
              points={`${crossSection.zStart},${crossSection.cy + crossSection.hw0} ${crossSection.zThroat},${crossSection.cy + crossSection.hw0} ${crossSection.zMouth},${crossSection.cy + crossSection.hw1}`}
              fill="none"
              stroke="var(--c-ink)"
              strokeWidth={2.2}
            />
            {/* Dimension annotations */}
            <text
              x={crossSection.zStart + 4}
              y={crossSection.cy - crossSection.hw0 - 6}
              fontSize="10"
              fontFamily="var(--f-mono)"
              fill="var(--c-ink3)"
            >
              {crossSection.isE ? `b=${crossSection.w0.toFixed(1)}` : `a=${crossSection.w0.toFixed(1)}`} mm
            </text>
            <text
              x={crossSection.zMouth + 5}
              y={crossSection.cy - crossSection.hw1 + 10}
              fontSize="10.5"
              fontFamily="var(--f-mono)"
              fill="var(--c-geom)"
              fontWeight="600"
            >
              {crossSection.isE ? `b₁=${crossSection.w1.toFixed(1)}` : `a₁=${crossSection.w1.toFixed(1)}`}
            </text>
            <text
              x={(crossSection.zThroat + crossSection.zMouth) / 2}
              y={196}
              textAnchor="middle"
              fontSize="10.5"
              fontFamily="var(--f-mono)"
              fill="var(--c-ink2)"
            >
              轴向长 p = {crossSection.p.toFixed(1)} mm ({(crossSection.p / analysis.lambdaMm).toFixed(2)}λ)
            </text>
            {/* Crescent phase label */}
            <text
              x={Math.min(258, crossSection.zMouth - 4)}
              y={20}
              textAnchor="end"
              fontSize="11"
              fontFamily="var(--f-mono)"
              fill="var(--c-phase)"
              fontWeight="600"
            >
              月牙落差 {crossSection.isE ? 's' : 't'} = {crossSection.phaseErr.toFixed(3)}λ (最佳 {crossSection.optTarget})
            </text>
          </svg>

          <div
            className="num"
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              fontSize: 11,
              color: 'var(--c-ink3)',
              borderTop: '1px solid var(--c-rule)',
              paddingTop: 6,
            }}
          >
            <span>半张角 E: {analysis.halfAngleEDeg.toFixed(1)}° / H: {analysis.halfAngleHDeg.toFixed(1)}°</span>
            <span style={{ color: analysis.sSlant > 0.35 || analysis.tSlant > 0.5 ? 'var(--c-warn)' : 'var(--c-ok)' }}>
              {analysis.sSlant > 0.35 || analysis.tSlant > 0.5 ? '过度张开·相位自消' : '相位误差健康'}
            </span>
          </div>
        </div>

        {/* Center: Either Radiation Pattern OR G2 Fixed-Length Sweep Chart */}
        <div
          style={{
            border: '1px solid var(--c-rule)',
            borderRadius: 6,
            background: 'var(--c-paper)',
            padding: '10px 10px 8px',
          }}
        >
          {state.mode === 'sweep' ? (
            <>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '4px 8px', marginBottom: 6 }}>
                <span style={{ fontSize: 12, fontWeight: 500, color: 'var(--c-ink)' }}>
                  固定轴长 p = {effectiveDims.pMm.toFixed(1)} mm：增益 vs 口径 b₁
                </span>
                <span className="num" style={{ fontSize: 11, color: 'var(--c-ok)' }}>
                  峰值 {sweepData.peak.exactDbi.toFixed(2)} dBi @ {sweepData.peak.b1.toFixed(0)} mm
                </span>
              </div>
              <svg viewBox={`0 0 ${patW} ${patH}`} style={{ width: '100%', height: 'auto', display: 'block' }}>
                {[10, 15, 20, 25, 30].map((db) => (
                  <g key={db}>
                    <line
                      x1={padL}
                      y1={mapSwY(db)}
                      x2={patW - padR}
                      y2={mapSwY(db)}
                      stroke="var(--c-rule)"
                      strokeDasharray={db === 20 ? '3 3' : undefined}
                    />
                    <text
                      x={padL - 5}
                      y={mapSwY(db) + 3.5}
                      textAnchor="end"
                      fontSize="9.5"
                      fontFamily="var(--f-mono)"
                      fill="var(--c-ink3)"
                    >
                      {db}
                    </text>
                  </g>
                ))}
                {[50, 100, 150, 200].map((bTick) => {
                  if (bTick < sweepData.bMin || bTick > sweepData.bMax) return null;
                  return (
                    <text
                      key={bTick}
                      x={mapSwX(bTick)}
                      y={patH - 8}
                      textAnchor="middle"
                      fontSize="9.5"
                      fontFamily="var(--f-mono)"
                      fill="var(--c-ink3)"
                    >
                      {bTick}mm
                    </text>
                  );
                })}
                {/* Area-limit 4*pi*A/lambda^2 dashed curve */}
                <path
                  d={sweepAreaPath}
                  fill="none"
                  stroke="var(--c-ink3)"
                  strokeWidth={1.3}
                  strokeDasharray="4 3"
                />
                {/* Exact Fresnel horn gain solid curve */}
                <path d={sweepExactPath} fill="none" stroke="var(--c-beam)" strokeWidth={2.2} />
                {/* Peak marker */}
                <circle
                  cx={mapSwX(sweepData.peak.b1)}
                  cy={mapSwY(sweepData.peak.exactDbi)}
                  r={4}
                  fill="var(--c-ok)"
                />
                {/* Current b1 cursor */}
                <line
                  x1={mapSwX(effectiveDims.b1Mm)}
                  y1={padT}
                  x2={mapSwX(effectiveDims.b1Mm)}
                  y2={patH - padB}
                  stroke="var(--c-warn)"
                  strokeDasharray="3 2"
                />
                <circle
                  cx={mapSwX(effectiveDims.b1Mm)}
                  cy={mapSwY(analysis.gainExactDbi)}
                  r={5}
                  fill="var(--c-warn)"
                  stroke="var(--c-paper)"
                  strokeWidth={1.5}
                />
                {/* Legend */}
                <text x={padL + 6} y={padT + 12} fontSize="10" fontFamily="var(--f-ui)" fill="var(--c-ink3)">
                  ┄ 4πA/λ² 理论面积上限（{analysis.areaLimitDbi.toFixed(1)} dBi）
                </text>
                <text x={padL + 6} y={padT + 25} fontSize="10" fontFamily="var(--f-ui)" fill="var(--c-beam)">
                  ━ 菲涅耳精确增益（{analysis.gainExactDbi.toFixed(2)} dBi）
                </text>
              </svg>
              <div style={{ fontSize: 11, color: 'var(--c-ink3)', borderTop: '1px solid var(--c-rule)', paddingTop: 6 }}>
                注意看：b₁ 超过 ~104 mm 后，虚线（面积上限）继续显著上升，实线（真实增益）却掉头向下——口面二次相位差导致主瓣展宽与轴向增益下降。
              </div>
            </>
          ) : (
            <>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 6 }}>
                <span style={{ fontSize: 12, fontWeight: 500, color: 'var(--c-ink)' }}>
                  E 面 / H 面远场方向图（dB）
                </span>
                <label style={{ display: 'inline-flex', alignItems: 'center', gap: 4, fontSize: 11, color: 'var(--c-ink2)', cursor: 'pointer' }}>
                  <input
                    type="checkbox"
                    checked={state.compareExactSpherical}
                    onChange={(e) => onChange({ compareExactSpherical: e.target.checked })}
                  />
                  A3 精确球面相位叠画
                </label>
              </div>
              <svg viewBox={`0 0 ${patW} ${patH}`} style={{ width: '100%', height: 'auto', display: 'block' }}>
                {[0, -10, -20, -30, -40].map((db) => (
                  <g key={db}>
                    <line
                      x1={padL}
                      y1={mapDb(db)}
                      x2={patW - padR}
                      y2={mapDb(db)}
                      stroke="var(--c-rule)"
                    />
                    <text
                      x={padL - 5}
                      y={mapDb(db) + 3.5}
                      textAnchor="end"
                      fontSize="9.5"
                      fontFamily="var(--f-mono)"
                      fill="var(--c-ink3)"
                    >
                      {db}
                    </text>
                  </g>
                ))}
                {[-60, -30, 0, 30, 60].map((ang) => (
                  <text
                    key={ang}
                    x={mapAng(ang)}
                    y={patH - 8}
                    textAnchor="middle"
                    fontSize="9.5"
                    fontFamily="var(--f-mono)"
                    fill="var(--c-ink3)"
                  >
                    {ang}°
                  </text>
                ))}
                <path d={eQuadPath} fill="none" stroke="var(--c-beam)" strokeWidth={1.9} />
                <path d={hQuadPath} fill="none" stroke="var(--c-amp)" strokeWidth={1.9} />
                {patternsSph && (
                  <>
                    <path d={eSphPath} fill="none" stroke="var(--c-beam)" strokeWidth={1.2} strokeDasharray="3 2" opacity={0.8} />
                    <path d={hSphPath} fill="none" stroke="var(--c-amp)" strokeWidth={1.2} strokeDasharray="3 2" opacity={0.8} />
                  </>
                )}
              </svg>
              <div
                className="num"
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  fontSize: 11,
                  color: 'var(--c-ink2)',
                  borderTop: '1px solid var(--c-rule)',
                  paddingTop: 6,
                }}
              >
                <span style={{ color: 'var(--c-beam)' }}>
                  ━ E 面: HPBW {patternsQuad.hpbwEDeg.toFixed(1)}° · SLL {patternsQuad.sllEDb.toFixed(1)} dB
                </span>
                <span style={{ color: 'var(--c-amp)' }}>
                  ━ H 面: HPBW {patternsQuad.hpbwHDeg.toFixed(1)}° · SLL {patternsQuad.sllHDb.toFixed(1)} dB
                </span>
              </div>
            </>
          )}
        </div>

        {/* Right: Exact Numerical Readout Panel */}
        <div
          style={{
            border: '1px solid var(--c-rule)',
            borderRadius: 6,
            background: 'var(--c-paper)',
            padding: '10px 12px',
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'space-between',
            gap: 8,
          }}
        >
          <div style={{ fontSize: 12, fontWeight: 500, color: 'var(--c-ink)' }}>
            菲涅耳精确读数 vs 0.51 经验法则
          </div>
          <div className="ro-list">
            <div className="ro">
              <span className="k">精确增益 G</span>
              <span className="v num" style={{ color: 'var(--c-beam)' }}>
                {analysis.gainExactDbi.toFixed(2)} dBi
              </span>
            </div>
            <div className="ro">
              <span className="k">0.51 法则 / 面积上限</span>
              <span className="v num">
                {analysis.gainRuleDbi.toFixed(2)} / {analysis.areaLimitDbi.toFixed(1)}
              </span>
            </div>
            <div className="ro">
              <span className="k">口径效率 η_ap</span>
              <span className="v num" style={{ color: analysis.etaAp >= 0.48 ? 'var(--c-ok)' : 'var(--c-warn)' }}>
                {(analysis.etaAp * 100).toFixed(1)}% ({analysis.etaAp.toFixed(3)})
              </span>
            </div>
            <div className="ro">
              <span className="k">开口波导对比</span>
              <span className="v num">
                {openWgDbi.toFixed(2)} dBi (+{(analysis.gainExactDbi - openWgDbi).toFixed(1)})
              </span>
            </div>
            <div className="ro">
              <span className="k">E 面相位落差 s</span>
              <span className="v num" style={{ color: Math.abs(analysis.sSlant - 0.25) < 0.04 ? 'var(--c-ok)' : 'var(--c-phase)' }}>
                {analysis.sSlant.toFixed(3)}λ (轴 {analysis.sAxial.toFixed(3)})
              </span>
            </div>
            <div className="ro">
              <span className="k">H 面相位落差 t</span>
              <span className="v num" style={{ color: Math.abs(analysis.tSlant - 0.375) < 0.05 ? 'var(--c-ok)' : 'var(--c-phase)' }}>
                {analysis.tSlant.toFixed(3)}λ (轴 {analysis.tAxial.toFixed(3)})
              </span>
            </div>
          </div>

          <div
            className="num"
            style={{
              fontSize: 11,
              color: 'var(--c-ink3)',
              background: 'var(--c-sunk)',
              borderRadius: 5,
              padding: '6px 8px',
              lineHeight: '17px',
            }}
          >
            口面 {effectiveDims.a1Mm.toFixed(1)} × {effectiveDims.b1Mm.toFixed(1)} mm · 轴长 p = {effectiveDims.pMm.toFixed(1)} mm
            {effectiveDims.chi !== null && (
              <>
                <br />
                Balanis (13-56) 精确解：χ = {effectiveDims.chi.toFixed(4)}，p_e = {effectiveDims.peMm?.toFixed(2)} ≡ p_h = {effectiveDims.phMm?.toFixed(2)} mm
              </>
            )}
          </div>
        </div>
      </div>

      {/* Sliders Bar */}
      <div className="ctrl ctrl-grid" style={{ borderTop: '1px solid var(--c-rule)' }}>
        <label className="sl">
          <span className="lb">
            频率 f <b className="num">{state.freqGhz.toFixed(2)} GHz (λ={analysis.lambdaMm.toFixed(1)} mm)</b>
          </span>
          <input
            type="range"
            min={wg.freqRangeGhz[0]}
            max={wg.freqRangeGhz[1]}
            step={0.1}
            value={state.freqGhz}
            onChange={(e) => onChange({ freqGhz: Number(e.target.value) })}
          />
        </label>

        {state.mode === 'optimum' ? (
          <label className="sl">
            <span className="lb">
              目标增益 G₀ <b className="num">{state.targetGainDbi.toFixed(1)} dBi</b>
            </span>
            <input
              type="range"
              min={10}
              max={25}
              step={0.5}
              value={state.targetGainDbi}
              onChange={(e) => onChange({ targetGainDbi: Number(e.target.value) })}
            />
          </label>
        ) : state.mode === 'sweep' ? (
          <>
            <label className="sl">
              <span className="lb">
                固定轴长 p <b className="num">{state.pMm.toFixed(1)} mm</b>
              </span>
              <input
                type="range"
                min={60}
                max={260}
                step={0.5}
                value={state.pMm}
                onChange={(e) => onChange({ pMm: Number(e.target.value) })}
              />
            </label>
            <label className="sl">
              <span className="lb">
                扫描口面 b₁（自动联动 a₁=1.288 b₁） <b className="num">{state.b1Mm.toFixed(1)} mm</b>
              </span>
              <input
                type="range"
                min={Math.ceil(wg.bMm + 10)}
                max={220}
                step={1}
                value={state.b1Mm}
                onChange={(e) => onChange({ b1Mm: Number(e.target.value) })}
              />
            </label>
          </>
        ) : (
          <>
            <label className="sl">
              <span className="lb">
                H 面口宽 a₁ <b className="num">{effectiveDims.a1Mm.toFixed(1)} mm</b>
              </span>
              <input
                type="range"
                min={Math.ceil(wg.aMm + 2)}
                max={Math.round(analysis.lambdaMm * 10)}
                step={1}
                disabled={state.hornType === 'e-sectoral'}
                value={state.a1Mm}
                onChange={(e) => onChange({ a1Mm: Number(e.target.value) })}
              />
            </label>
            <label className="sl">
              <span className="lb">
                E 面口高 b₁ <b className="num">{effectiveDims.b1Mm.toFixed(1)} mm</b>
              </span>
              <input
                type="range"
                min={Math.ceil(wg.bMm + 2)}
                max={Math.round(analysis.lambdaMm * 8)}
                step={1}
                disabled={state.hornType === 'h-sectoral'}
                value={state.b1Mm}
                onChange={(e) => onChange({ b1Mm: Number(e.target.value) })}
              />
            </label>
            <label className="sl">
              <span className="lb">
                轴向长度 p <b className="num">{state.pMm.toFixed(1)} mm</b>
              </span>
              <input
                type="range"
                min={Math.round(analysis.lambdaMm * 1.2)}
                max={Math.round(analysis.lambdaMm * 15)}
                step={1}
                value={state.pMm}
                onChange={(e) => onChange({ pMm: Number(e.target.value) })}
              />
            </label>
          </>
        )}
      </div>
    </div>
      </MathProse>
  );
}
