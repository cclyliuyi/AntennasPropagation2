/**
 * Flagship Virtual Microwave Anechoic Chamber Lab (Ch08 §8.4)
 * Unifies two complete interactive measurement systems in one realistic facility:
 *   1. Far-Field Measurement System (远场测量系统): selectable physical AUTs,
 *      azimuth turntable sweep (-90°..+90°), polarization alignment Δχ, finite-range
 *      check (R vs 2D²/λ) + CATR collimator toggle, wall reflectivity, live VNA
 *      rectangular/polar pattern plotter, RSS uncertainty budget, and P10 ReconcileCard.
 *   2. Planar Near-Field Measurement System (平面近场测量系统): stationary AUT +
 *      animated XY serpentine gantry with OEWG probe, co/cross-pol toggle, progressive
 *      2D near-field amplitude/phase heatmap, 2D FFT NF→FF reconstructed pattern with
 *      valid-angle ±θ_v shading & spatial aliasing alert, plus G-12 scanner planner.
 */

import { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Compass,
  Grid2x2,
  Pause,
  Play,
  Radar,
  RotateCcw,
} from 'lucide-react';
import {
  C0,
} from '../../kernel/constants.ts';
import {
  type MeasurementCutPlane,
  type NfAutPreset,
  type VirtualAutId,
  VIRTUAL_AUT_SPECS,
  computePolarizationMismatchDeg,
  computeProgressiveNearFieldScan,
  evaluateSweepSampleAt,
  finiteRangeAperturePattern,
  finiteRangeArrayPattern,
  getVirtualAutSpec,
  planNearFieldScan,
  requiredReflectivityForSllDb,
  rssUncertaintyBudget,
  simulatePlanarNfFf,
  simulateVirtualFarFieldSweep,
} from '../../kernel/mimo/index.ts';
import { ReconcileCard } from './ReconcileCard.tsx';
import {
  FarFieldChamber3DViewport,
  NearFieldChamber3DViewport,
} from './AnechoicChamber3DViewport.tsx';
import type { S5Preset } from './S5AnechoicChamber.tsx';
import type { S6Preset } from './S6NearFieldTransform.tsx';
import { MathProse } from '../RichText.tsx';

type ChamberSystem = 'far_field' | 'near_field';
type PatternPlotMode = 'rect' | 'polar';
type NfMapMode = 'amp' | 'phase';

interface VirtualAnechoicChamberLabProps {
  s5Preset?: S5Preset | null;
  s6Preset?: S6Preset | null;
}

function mapLegacyAut(aut?: S5Preset['aut']): VirtualAutId {
  if (aut === 'horn20') return 'horn20';
  if (aut === 'taylor40') return 'taylor40';
  if (aut === 'uniform' || aut === 'ula16') return 'patch_ula8';
  return 'horn20';
}

export function VirtualAnechoicChamberLab({
  s5Preset,
  s6Preset,
}: VirtualAnechoicChamberLabProps) {
  const [system, setSystem] = useState<ChamberSystem>('far_field');

  // --- Far-Field Measurement System State ---
  const [autId, setAutId] = useState<VirtualAutId>('horn20');
  const [cutPlane, setCutPlane] = useState<MeasurementCutPlane>('H');
  const [txPolDeg, setTxPolDeg] = useState(0); // Independent Tx horn polarization rotation (0° V-Pol .. 90° H-Pol)
  const [catrMode, setCatrMode] = useState(false);
  const [freqGhz, setFreqGhz] = useState(10);
  const [daM, setDaM] = useState(0.16);
  const [logR, setLogR] = useState(Math.log10(6));
  const [reflDb, setReflDb] = useState(-40);
  const [turntableDeg, setTurntableDeg] = useState(0);
  const [sweepMaxDeg, setSweepMaxDeg] = useState(180); // 180 => full -180°..+180° curve shown; during live sweep progresses -180 -> +180
  const [isFfSweeping, setIsFfSweeping] = useState(false);
  const [plotMode, setPlotMode] = useState<PatternPlotMode>('polar');

  // --- Planar Near-Field Measurement System State ---
  const [nfAutPreset, setNfAutPreset] = useState<NfAutPreset>('uniform_sq');
  const [daLambda, setDaLambda] = useState(6);
  const [probeDistLambda, setProbeDistLambda] = useState(3);
  const [scanLambda, setScanLambda] = useState(18);
  const [spacingLambda, setSpacingLambda] = useState(0.5);
  const [edgeWindow, setEdgeWindow] = useState(false);
  const [nfCrossPol, setNfCrossPol] = useState(false);
  const [nfMapMode, setNfMapMode] = useState<NfMapMode>('amp');
  const [nfProgress, setNfProgress] = useState(1.0); // 1.0 = full scan ready immediately; user can replay live scan
  const [isNfScanning, setIsNfScanning] = useState(false);
  const [planAngleDeg, setPlanAngleDeg] = useState(45);

  const rafRef = useRef<number | null>(null);

  // Sync external S5 presets (Derivations D5 / Misconceptions / What-Ifs)
  useEffect(() => {
    if (!s5Preset) return;
    setSystem('far_field');
    setIsFfSweeping(false);
    setSweepMaxDeg(180);
    if (s5Preset.mode) setCatrMode(s5Preset.mode === 'catr');
    if (s5Preset.aut) setAutId(mapLegacyAut(s5Preset.aut));
    if (s5Preset.freqGhz !== undefined) setFreqGhz(s5Preset.freqGhz);
    if (s5Preset.daM !== undefined) setDaM(s5Preset.daM);
    if (s5Preset.rangeM !== undefined) {
      setLogR(Math.log10(Math.max(0.5, Math.min(150, s5Preset.rangeM))));
    }
    if (s5Preset.reflDb !== undefined) setReflDb(s5Preset.reflDb);
  }, [s5Preset]);

  // Sync external S6 presets (Derivations D6 / Misconceptions / What-Ifs)
  useEffect(() => {
    if (!s6Preset) return;
    setSystem('near_field');
    setIsNfScanning(false);
    setNfProgress(1.0);
    if (s6Preset.autPreset) setNfAutPreset(s6Preset.autPreset);
    if (s6Preset.daLambda !== undefined) setDaLambda(s6Preset.daLambda);
    if (s6Preset.probeDistLambda !== undefined) setProbeDistLambda(s6Preset.probeDistLambda);
    if (s6Preset.scanLambda !== undefined) setScanLambda(s6Preset.scanLambda);
    if (s6Preset.spacingLambda !== undefined) setSpacingLambda(s6Preset.spacingLambda);
    if (s6Preset.edgeWindow !== undefined) setEdgeWindow(s6Preset.edgeWindow);
  }, [s6Preset]);

  // Animated Far-Field Turntable Full 360° Sweep (-180° -> +180°)
  useEffect(() => {
    if (!isFfSweeping || system !== 'far_field') return;
    let lastTs = performance.now();
    const step = (ts: number) => {
      const dt = Math.min(0.08, (ts - lastTs) / 1000);
      lastTs = ts;
      setTurntableDeg((prev) => {
        const next = prev + dt * 72; // 72 deg/s => 5 sec full -180..+180 revolution
        if (next >= 180) {
          setSweepMaxDeg(180);
          setIsFfSweeping(false);
          return 180;
        }
        setSweepMaxDeg((m) => Math.max(m, next));
        return next;
      });
      rafRef.current = requestAnimationFrame(step);
    };
    rafRef.current = requestAnimationFrame(step);
    return () => {
      if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
    };
  }, [isFfSweeping, system]);

  // Animated Planar Near-Field XY Gantry Scan
  useEffect(() => {
    if (!isNfScanning || system !== 'near_field') return;
    let lastTs = performance.now();
    const step = (ts: number) => {
      const dt = Math.min(0.08, (ts - lastTs) / 1000);
      lastTs = ts;
      setNfProgress((prev) => {
        const next = prev + dt * 0.22; // ~4.5 sec complete raster scan
        if (next >= 1) {
          setIsNfScanning(false);
          return 1;
        }
        return next;
      });
      rafRef.current = requestAnimationFrame(step);
    };
    rafRef.current = requestAnimationFrame(step);
    return () => {
      if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
    };
  }, [isNfScanning, system]);

  // --- Far-Field Derived Physics ---
  const autSpec = getVirtualAutSpec(autId);
  const autRollDeg = cutPlane === 'E' ? 90 : 0;
  const polMismatchDeg = computePolarizationMismatchDeg(txPolDeg, autRollDeg);
  const rangeM = Math.pow(10, logR);
  const lambdaM = C0 / (freqGhz * 1e9);

  const ffSweep = useMemo(
    () =>
      simulateVirtualFarFieldSweep({
        autId,
        cutPlane,
        freqGhz,
        daM,
        rangeM,
        reflDb,
        polMismatchDeg,
        catrMode,
      }),
    [autId, cutPlane, freqGhz, daM, rangeM, reflDb, polMismatchDeg, catrMode],
  );

  const liveSample = useMemo(
    () => evaluateSweepSampleAt(ffSweep, turntableDeg),
    [ffSweep, turntableDeg],
  );

  // P10 Dual-Algorithm Reconciliation (16-element ULA exact spherical sum vs Aperture FFT)
  const p10Reconcile = useMemo(() => {
    const nElem = 16;
    const dLam = 0.5;
    const effDa = nElem * dLam * lambdaM;
    const effectiveR = catrMode ? Math.max(rangeM, ((2 * daM * daM) / lambdaM) * 7.5) : rangeM;
    const anglesCheck = Array.from({ length: 121 }, (_, i) => -30 + i * 0.5);
    const pathA = finiteRangeAperturePattern({
      daM: effDa,
      freqGhz,
      rangeM: effectiveR,
      taper: 'uniform',
      sourceBeamwidthDeg: 180,
      anglesDeg: anglesCheck,
    });
    const pathB = finiteRangeArrayPattern({
      nElem,
      dLambda: dLam,
      rangeLambda: effectiveR / lambdaM,
      anglesDeg: anglesCheck,
    });
    return {
      pathABias: pathA.gainBias1dDb,
      pathBBias: pathB.gainBiasDb,
      gainBiasDiff: Math.abs(pathA.gainBias1dDb - pathB.gainBiasDb),
      rangeRatio: effectiveR / ((2 * effDa * effDa) / lambdaM),
    };
  }, [catrMode, daM, freqGhz, lambdaM, rangeM]);

  // RSS Uncertainty Budget (including polarization alignment tolerance!)
  const budget = useMemo(() => {
    const rangeErr = catrMode ? 0.08 : Math.min(1.8, ffSweep.gainBias2dSquareDb * 0.55);
    const reflErr = Math.max(0.02, ffSweep.ripple.plusDb / Math.sqrt(2));
    const polErr = polMismatchDeg <= 2 ? 0.05 : Math.min(1.5, Math.abs(ffSweep.polLossDb) * 0.15 + 0.08);
    return rssUncertaintyBudget([
      { id: 'sgh', label: '标准增益喇叭定标', sigmaDb: 0.25 },
      { id: 'range', label: catrMode ? '紧缩场静区相位波纹' : '有限距离二次相位误差', sigmaDb: rangeErr },
      { id: 'refl', label: `暗室壁面反射波纹 (${reflDb} dB)`, sigmaDb: reflErr },
      { id: 'pol', label: `极化对准残差 (Δχ=${polMismatchDeg.toFixed(0)}°)`, sigmaDb: polErr },
      { id: 'mismatch', label: '端口失配与连接重复性', sigmaDb: 0.14 },
    ]);
  }, [catrMode, ffSweep.gainBias2dSquareDb, ffSweep.polLossDb, ffSweep.ripple.plusDb, polMismatchDeg, reflDb]);

  const reqReflFor30 = requiredReflectivityForSllDb(30, 1.0);
  const ratio = rangeM / Math.max(ffSweep.ffDistM, 1e-6);

  // --- Planar Near-Field Derived Physics ---
  const nfSim = useMemo(
    () =>
      simulatePlanarNfFf({
        autPreset: nfAutPreset,
        daLambda,
        probeDistLambda,
        scanLambda,
        spacingLambda,
        edgeWindow,
      }),
    [nfAutPreset, daLambda, probeDistLambda, scanLambda, spacingLambda, edgeWindow],
  );

  const gantry = useMemo(
    () => computeProgressiveNearFieldScan(nfSim, nfProgress, nfCrossPol),
    [nfSim, nfProgress, nfCrossPol],
  );

  const g12Plan = useMemo(
    () =>
      planNearFieldScan({
        daM: 1.2,
        freqGhz: 12,
        probeDistM: 0.15,
        targetValidAngleDeg: planAngleDeg,
        spacingLambda: 0.5,
      }),
    [planAngleDeg],
  );

  const nfffMatches = !nfSim.aliased && nfSim.validAngleDeg >= 15 && nfSim.maxDevInValidAngleDb < 1.2;

  const handleSelectCutPlane = (nextCut: MeasurementCutPlane) => {
    const nextRoll = nextCut === 'E' ? 90 : 0;
    // Preserve current Co-pol or Cross-pol state when switching H <-> E principal cut
    if (polMismatchDeg <= 5) {
      setTxPolDeg(nextRoll);
    } else if (polMismatchDeg >= 85) {
      setTxPolDeg(nextRoll === 0 ? 90 : 0);
    }
    setCutPlane(nextCut);
    setSweepMaxDeg(180);
  };

  const handleReset = () => {
    setIsFfSweeping(false);
    setIsNfScanning(false);
    if (system === 'far_field') {
      setAutId('horn20');
      setCutPlane('H');
      setTxPolDeg(0);
      setCatrMode(false);
      setFreqGhz(10);
      setDaM(0.16);
      setLogR(Math.log10(6));
      setReflDb(-40);
      setTurntableDeg(0);
      setSweepMaxDeg(180);
      setPlotMode('polar');
    } else {
      setNfAutPreset('uniform_sq');
      setDaLambda(6);
      setProbeDistLambda(3);
      setScanLambda(18);
      setSpacingLambda(0.5);
      setEdgeWindow(false);
      setNfCrossPol(false);
      setNfMapMode('amp');
      setNfProgress(1.0);
    }
  };

  const handleToggleFfSweep = () => {
    if (isFfSweeping) {
      setIsFfSweeping(false);
      return;
    }
    setTurntableDeg(-180);
    setSweepMaxDeg(-180);
    setIsFfSweeping(true);
  };

  const handleToggleNfScan = () => {
    if (isNfScanning) {
      setIsNfScanning(false);
      return;
    }
    if (nfProgress >= 0.99) setNfProgress(0.02);
    setIsNfScanning(true);
  };

  // Phase color helper for 2D near-field phase map (-pi..pi -> pine-teal / cream / copper cyclic map)
  const phaseColor = (rad: number) => {
    const t = (rad + Math.PI) / (2 * Math.PI); // [0, 1]
    const hue = Math.round(170 + t * 220) % 360;
    return `hsl(${hue}, 58%, 48%)`;
  };

  return (
    <MathProse>
      <div className="sb wide" id="sb-s5">
        {/* Preserve #sb-s6 anchor for Chapter 8 internal links & presets */}
        <span id="sb-s6" style={{ position: 'relative', top: -72, display: 'block', height: 0 }} />

        {/* Header & Primary Two-System Switcher */}
        <div className="sb-h" style={{ flexWrap: 'wrap', gap: 10 }}>
          <div className="sb-h-l">
            <span className="sb-tag">3D 虚拟暗室</span>
            <span className="sb-title">3D 微波暗室综合测量实验台（远场转台测向 · 平面近场扫描）</span>
          </div>
          <div className="sb-h-r" style={{ display: 'flex', flexWrap: 'wrap', gap: 6, alignItems: 'center' }}>
            <div
              role="tablist"
              aria-label="暗室测量系统模式"
              style={{
                display: 'inline-flex',
                border: '1px solid var(--c-rule)',
                borderRadius: 8,
                padding: 2,
                background: 'var(--c-bg2)',
                gap: 2,
              }}
            >
              <button
                type="button"
                role="tab"
                aria-selected={system === 'far_field'}
                className={`ibtn sm${system === 'far_field' ? ' on' : ''}`}
                style={{ border: 'none' }}
                onClick={() => {
                  setIsNfScanning(false);
                  setSystem('far_field');
                }}
              >
                <Radar size={13} />
                远场测量系统
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={system === 'near_field'}
                className={`ibtn sm${system === 'near_field' ? ' on' : ''}`}
                style={{ border: 'none' }}
                onClick={() => {
                  setIsFfSweeping(false);
                  setSystem('near_field');
                }}
              >
                <Grid2x2 size={13} />
                平面近场测量系统
              </button>
            </div>

            <button
              type="button"
              className="ibtn sm ghost"
              onClick={handleReset}
              aria-label="重置当前暗室参数"
            >
              <RotateCcw size={13} />
              重置
            </button>
          </div>
        </div>

        {/* ============================================================ */}
        {/* SYSTEM 1: FAR-FIELD MEASUREMENT SYSTEM                       */}
        {/* ============================================================ */}
        {system === 'far_field' ? (
          <>
            {/* AUT & Sweep Action Bar */}
            <div className="sb-ctrl" style={{ display: 'flex', flexWrap: 'wrap', gap: 6, alignItems: 'center' }}>
              <span style={{ fontSize: 12, fontWeight: 600, color: 'var(--c-ink2)', marginRight: 2 }}>
                待测天线 (AUT)
              </span>
              {VIRTUAL_AUT_SPECS.map((spec) => (
                <button
                  key={spec.id}
                  type="button"
                  className={`ibtn sm${autId === spec.id ? ' on' : ''}`}
                  onClick={() => {
                    setAutId(spec.id);
                    setDaM(spec.defaultDaM);
                    setFreqGhz(spec.defaultFreqGhz);
                    const suggestedR = Math.max(1.2, Math.min(24, (2 * spec.defaultDaM * spec.defaultDaM) / (C0 / (spec.defaultFreqGhz * 1e9)) * 1.15));
                    setLogR(Math.log10(suggestedR));
                    setSweepMaxDeg(180);
                  }}
                >
                  {spec.shortName}
                </button>
              ))}

              <button
                type="button"
                className={`ibtn sm${catrMode ? ' on' : ''}`}
                onClick={() => setCatrMode((v) => !v)}
              >
                紧缩场 CATR：{catrMode ? '开' : '关'}
              </button>

              <button
                type="button"
                className="ibtn sm"
                style={{
                  marginLeft: 'auto',
                  background: isFfSweeping ? 'var(--c-warn)' : 'var(--c-beam)',
                  color: '#fff',
                  borderColor: 'transparent',
                }}
                onClick={handleToggleFfSweep}
              >
                {isFfSweeping ? <Pause size={12} /> : <Play size={12} />}
                {isFfSweeping ? '暂停转台扫描' : '自动扫描 360° (−180°→+180°)'}
              </button>
            </div>

            <div className="sb-b" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
              {/* Full-Width Interactive 3D Far-Field Virtual Chamber Viewport */}
              <FarFieldChamber3DViewport
                autId={autId}
                autShortName={autSpec.shortName}
                cutPlane={cutPlane}
                autRollDeg={autRollDeg}
                txPolDeg={txPolDeg}
                catrMode={catrMode}
                daM={daM}
                rangeM={rangeM}
                ffDistM={ffSweep.ffDistM}
                edgePhaseDeg={ffSweep.edgePhaseDeg}
                reflDb={reflDb}
                turntableDeg={turntableDeg}
                polMismatchDeg={polMismatchDeg}
                polLossDb={ffSweep.polLossDb}
                liveMeasuredDb={liveSample.measuredDb}
                isSweeping={isFfSweeping}
              />

              {/* Compact AUT Hardware Caption + Dual-End Cut-Plane (H/E) & Polarization Controls */}
              <div
                style={{
                  display: 'flex',
                  flexWrap: 'wrap',
                  gap: 10,
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  padding: '9px 12px',
                  borderRadius: 8,
                  background: 'var(--c-bg2)',
                  border: '1px solid var(--c-rule)',
                  fontSize: 12,
                }}
              >
                <span style={{ color: 'var(--c-ink2)' }}>
                  <strong style={{ color: 'var(--c-ink)' }}>{autSpec.name}</strong> ·{' '}
                  {cutPlane === 'H' ? autSpec.hPlaneNote : autSpec.ePlaneNote}
                </span>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, alignItems: 'center' }}>
                  <span style={{ color: 'var(--c-ink3)', fontSize: 11.5 }}>AUT 滚转切面：</span>
                  <button
                    type="button"
                    className={`ibtn sm${cutPlane === 'H' ? ' on' : ''}`}
                    onClick={() => handleSelectCutPlane('H')}
                  >
                    H 面 (AUT 0°)
                  </button>
                  <button
                    type="button"
                    className={`ibtn sm${cutPlane === 'E' ? ' on' : ''}`}
                    onClick={() => handleSelectCutPlane('E')}
                  >
                    E 面 (AUT 90°)
                  </button>

                  <span style={{ color: 'var(--c-ink3)', fontSize: 11.5, marginLeft: 4 }}>极化对准：</span>
                  <button
                    type="button"
                    className={`ibtn sm${polMismatchDeg <= 1 ? ' on' : ''}`}
                    onClick={() => setTxPolDeg(autRollDeg)}
                  >
                    同极化 (Δχ=0°)
                  </button>
                  <button
                    type="button"
                    className={`ibtn sm${Math.abs(polMismatchDeg - 45) <= 1 ? ' on' : ''}`}
                    onClick={() => setTxPolDeg(45)}
                  >
                    45° 失配
                  </button>
                  <button
                    type="button"
                    className={`ibtn sm${polMismatchDeg >= 89 ? ' on' : ''}`}
                    onClick={() => setTxPolDeg(autRollDeg === 0 ? 90 : 0)}
                  >
                    交叉极化 (Δχ=90°)
                  </button>
                  <button
                    type="button"
                    className="ibtn sm"
                    onClick={() => setLogR(Math.log10(Math.max(0.5, Math.min(150, ffSweep.ffDistM))))}
                  >
                    设为 R = 2D²/λ ({ffSweep.ffDistM.toFixed(1)} m)
                  </button>
                </div>
              </div>

              {/* Controls Grid */}
              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))',
                  gap: 12,
                  padding: '12px 14px',
                  borderRadius: 10,
                  background: 'var(--c-bg2)',
                  border: '1px solid var(--c-rule)',
                }}
              >
                <label className="ctrl-item">
                  <div className="ctrl-top">
                    <span>方位转台角度 θ（360° 全周）</span>
                    <span className="num" style={{ color: 'var(--c-beam)', fontWeight: 600 }}>
                      {turntableDeg >= 0 ? `+${turntableDeg.toFixed(1)}` : turntableDeg.toFixed(1)}°
                    </span>
                  </div>
                  <input
                    type="range"
                    min={-180}
                    max={180}
                    step={0.5}
                    value={turntableDeg}
                    onChange={(e) => {
                      setIsFfSweeping(false);
                      setSweepMaxDeg(180);
                      setTurntableDeg(Number(e.target.value));
                    }}
                  />
                </label>

                <label className="ctrl-item">
                  <div className="ctrl-top">
                    <span>发射源极化角 χ_tx</span>
                    <span
                      className="num"
                      style={{ whiteSpace: 'nowrap', color: polMismatchDeg > 30 ? 'var(--c-warn)' : 'var(--c-ink)' }}
                    >
                      {txPolDeg.toFixed(0)}° (Δχ={polMismatchDeg.toFixed(0)}°)
                    </span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={90}
                    step={1}
                    value={txPolDeg}
                    onChange={(e) => setTxPolDeg(Number(e.target.value))}
                  />
                </label>

                <label className="ctrl-item">
                  <div className="ctrl-top">
                    <span>暗室测距 R</span>
                    <span
                      className="num"
                      style={{ whiteSpace: 'nowrap', color: !catrMode && ratio < 1 ? 'var(--c-warn)' : 'var(--c-ink)' }}
                    >
                      {rangeM.toFixed(1)} m ({ratio.toFixed(2)}×R_ff)
                    </span>
                  </div>
                  <input
                    type="range"
                    min={Math.log10(0.5)}
                    max={Math.log10(150)}
                    step={0.02}
                    value={logR}
                    onChange={(e) => setLogR(Number(e.target.value))}
                  />
                </label>

                <label className="ctrl-item">
                  <div className="ctrl-top">
                    <span>吸波壁面反射 (需≤{reqReflFor30.toFixed(0)}dB)</span>
                    <span className="num" style={{ whiteSpace: 'nowrap', color: reflDb > -35 ? 'var(--c-warn)' : 'var(--c-ink)' }}>
                      {reflDb} dB
                    </span>
                  </div>
                  <input
                    type="range"
                    min={-80}
                    max={-20}
                    step={2}
                    value={reflDb}
                    onChange={(e) => setReflDb(Number(e.target.value))}
                  />
                </label>

                <label className="ctrl-item">
                  <div className="ctrl-top">
                    <span>工作频率 f</span>
                    <span className="num">
                      {freqGhz} GHz (λ={(lambdaM * 1000).toFixed(1)} mm)
                    </span>
                  </div>
                  <input
                    type="range"
                    min={1}
                    max={40}
                    step={1}
                    value={freqGhz}
                    onChange={(e) => setFreqGhz(Number(e.target.value))}
                  />
                </label>

                <label className="ctrl-item">
                  <div className="ctrl-top">
                    <span>待测口径尺寸 D_a</span>
                    <span className="num">{daM.toFixed(2)} m</span>
                  </div>
                  <input
                    type="range"
                    min={0.1}
                    max={1.2}
                    step={0.02}
                    value={daM}
                    onChange={(e) => setDaM(Number(e.target.value))}
                  />
                </label>
              </div>

              {/* Bottom 2-Column Analysis: VNA Pattern Plotter + RSS Uncertainty Budget */}
              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))',
                  gap: 14,
                }}
              >
                {/* Left: Live VNA Pattern Plotter (Rectangular or Polar) */}
                <div
                  style={{
                    background: 'var(--c-bg2)',
                    border: '1px solid var(--c-rule)',
                    borderRadius: 10,
                    padding: 12,
                    display: 'flex',
                    flexDirection: 'column',
                    justifyContent: 'space-between',
                  }}
                >
                  <div>
                    <div
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        gap: 8,
                        marginBottom: 8,
                        flexWrap: 'wrap',
                      }}
                    >
                      <span style={{ fontSize: 12.5, fontWeight: 600, color: 'var(--c-ink)' }}>
                        VNA 实测 {cutPlane} 面方向图（−180°~+180°）
                      </span>
                      <div style={{ display: 'flex', gap: 4 }}>
                        <button
                          type="button"
                          className={`ibtn sm${plotMode === 'polar' ? ' on' : ''}`}
                          onClick={() => setPlotMode('polar')}
                        >
                          <Compass size={11} />
                          360° 极坐标图
                        </button>
                        <button
                          type="button"
                          className={`ibtn sm${plotMode === 'rect' ? ' on' : ''}`}
                          onClick={() => setPlotMode('rect')}
                        >
                          直角 dB 图
                        </button>
                      </div>
                    </div>

                    {plotMode === 'rect' ? (
                      <svg viewBox="0 0 390 228" style={{ width: '100%', height: 'auto', display: 'block' }}>
                        {(() => {
                          const span = 180;
                          const xOf = (deg: number) => 38 + ((deg + span) / (2 * span)) * 338;
                          const yOf = (db: number) => 16 + ((-Math.max(-55, Math.min(2, db))) / 57) * 184;
                          const subIdx = ffSweep.anglesDeg.map((d, i) => ({ d, i }));
                          const ffPath = subIdx
                            .map((o, k) => `${k === 0 ? 'M' : 'L'}${xOf(o.d).toFixed(1)},${yOf(ffSweep.trueFarFieldDb[o.i]).toFixed(1)}`)
                            .join(' ');
                          const sweptSub = subIdx.filter((o) => o.d <= sweepMaxDeg + 0.01);
                          const measPath = sweptSub
                            .map((o, k) => `${k === 0 ? 'M' : 'L'}${xOf(o.d).toFixed(1)},${yOf(ffSweep.measuredPolarizedDb[o.i]).toFixed(1)}`)
                            .join(' ');
                          const clampedMarkerDeg = Math.max(-span, Math.min(span, turntableDeg));
                          return (
                            <>
                              {[0, -10, -20, -30, -40, -50].map((db) => (
                                <g key={db}>
                                  <line x1="38" y1={yOf(db)} x2="376" y2={yOf(db)} stroke="var(--c-rule)" strokeWidth="0.8" />
                                  <text x="33" y={yOf(db) + 3} textAnchor="end" fontSize="9" fill="var(--c-ink3)" fontFamily="var(--font-mono)">
                                    {db}
                                  </text>
                                </g>
                              ))}
                              {[-180, -90, 0, 90, 180].map((deg) => (
                                <g key={deg}>
                                  <line
                                    x1={xOf(deg)}
                                    y1="16"
                                    x2={xOf(deg)}
                                    y2="200"
                                    stroke="var(--c-rule)"
                                    strokeWidth={deg === 0 ? '1' : '0.6'}
                                    strokeDasharray={deg === 0 ? undefined : '2 3'}
                                  />
                                  <text x={xOf(deg)} y="216" textAnchor="middle" fontSize="9" fill="var(--c-ink3)" fontFamily="var(--font-mono)">
                                    {deg > 0 ? `+${deg}°` : `${deg}°`}
                                  </text>
                                </g>
                              ))}
                              {/* Ideal Far-Field */}
                              <path d={ffPath} fill="none" stroke="var(--c-ink3)" strokeWidth="1.4" strokeDasharray="4 3" />
                              {/* Measured Chamber Pattern (with polarization & wall reflection) */}
                              {measPath && (
                                <path
                                  d={measPath}
                                  fill="none"
                                  stroke={polMismatchDeg > 45 ? 'var(--c-warn)' : 'var(--c-beam)'}
                                  strokeWidth="2.1"
                                />
                              )}
                              {/* Current turntable vertical cursor & sample dot */}
                              <line
                                x1={xOf(clampedMarkerDeg)}
                                y1="16"
                                x2={xOf(clampedMarkerDeg)}
                                y2="200"
                                stroke="var(--c-warn)"
                                strokeWidth="1"
                                strokeDasharray="3 2"
                                opacity="0.7"
                              />
                              <circle
                                cx={xOf(clampedMarkerDeg)}
                                cy={yOf(liveSample.measuredDb)}
                                r="4.5"
                                fill="var(--c-warn)"
                                stroke="var(--c-panel)"
                                strokeWidth="1.5"
                              />
                            </>
                          );
                        })()}
                      </svg>
                    ) : (
                      <svg viewBox="0 0 320 228" style={{ width: '100%', maxHeight: 232, display: 'block', margin: '0 auto' }}>
                        {(() => {
                          const cx = 160;
                          const cy = 114;
                          const maxR = 88;
                          const minDb = -45;
                          const rOf = (db: number) => ((Math.max(minDb, Math.min(0, db)) - minDb) / -minDb) * maxR;
                          const pt = (deg: number, db: number): [number, number] => {
                            const rad = ((deg - 90) * Math.PI) / 180;
                            const r = rOf(db);
                            return [cx + r * Math.cos(rad), cy + r * Math.sin(rad)];
                          };
                          const ffPath = ffSweep.anglesDeg
                            .map((d, i) => {
                              const [x, y] = pt(d, ffSweep.trueFarFieldDb[i]);
                              return `${i === 0 ? 'M' : 'L'}${x.toFixed(1)},${y.toFixed(1)}`;
                            })
                            .join(' ');
                          const swept = ffSweep.anglesDeg
                            .map((d, i) => ({ d, i }))
                            .filter((o) => o.d <= sweepMaxDeg + 0.01);
                          const measPath = swept
                            .map((o, k) => {
                              const [x, y] = pt(o.d, ffSweep.measuredPolarizedDb[o.i]);
                              return `${k === 0 ? 'M' : 'L'}${x.toFixed(1)},${y.toFixed(1)}`;
                            })
                            .join(' ');
                          const [mx, my] = pt(turntableDeg, liveSample.measuredDb);
                          return (
                            <>
                              {/* Full 360° concentric dB rings (0, -15, -30 dB) */}
                              {[0, -15, -30].map((db) => {
                                const r = rOf(db);
                                return (
                                  <g key={db}>
                                    <circle
                                      cx={cx}
                                      cy={cy}
                                      r={r}
                                      fill="none"
                                      stroke="var(--c-rule)"
                                      strokeWidth={db === 0 ? '1.1' : '0.8'}
                                    />
                                    <text
                                      x={cx + 3}
                                      y={cy - r + 9}
                                      fontSize="8"
                                      fill="var(--c-ink3)"
                                      fontFamily="var(--font-mono)"
                                    >
                                      {db}dB
                                    </text>
                                  </g>
                                );
                              })}
                              {/* Full 360° radial angle spokes every 30° */}
                              {[0, 30, 60, 90, 120, 150, 180, -150, -120, -90, -60, -30].map((deg) => {
                                const [x, y] = pt(deg, 0);
                                const isCardinal = deg % 90 === 0;
                                const labelR = maxR + 13;
                                const rad = ((deg - 90) * Math.PI) / 180;
                                const lx = cx + labelR * Math.cos(rad);
                                const ly = cy + labelR * Math.sin(rad) + 3;
                                return (
                                  <g key={deg}>
                                    <line
                                      x1={cx}
                                      y1={cy}
                                      x2={x}
                                      y2={y}
                                      stroke="var(--c-rule)"
                                      strokeWidth={isCardinal ? '0.95' : '0.55'}
                                      strokeDasharray={isCardinal ? undefined : '2 3'}
                                    />
                                    {(isCardinal || Math.abs(deg) === 60 || Math.abs(deg) === 120) && (
                                      <text
                                        x={lx}
                                        y={ly}
                                        textAnchor="middle"
                                        fontSize="8.5"
                                        fontWeight={isCardinal ? 600 : 400}
                                        fill={deg === 0 ? 'var(--c-beam)' : 'var(--c-ink3)'}
                                        fontFamily="var(--font-mono)"
                                      >
                                        {deg === 180 ? '±180°' : deg > 0 ? `+${deg}°` : `${deg}°`}
                                      </text>
                                    )}
                                  </g>
                                );
                              })}
                              {/* Ideal Far-Field 360° reference */}
                              <path d={ffPath} fill="none" stroke="var(--c-ink3)" strokeWidth="1.35" strokeDasharray="4 3" />
                              {/* Measured Chamber Pattern (with polarization & wall reflection) */}
                              {measPath && (
                                <path
                                  d={measPath}
                                  fill={polMismatchDeg > 45 ? 'rgba(234, 88, 12, 0.08)' : 'rgba(15, 118, 110, 0.11)'}
                                  stroke={polMismatchDeg > 45 ? 'var(--c-warn)' : 'var(--c-beam)'}
                                  strokeWidth="2.1"
                                />
                              )}
                              {/* Live turntable angle pointer */}
                              <line x1={cx} y1={cy} x2={mx} y2={my} stroke="var(--c-warn)" strokeWidth="1.2" strokeDasharray="3 2" />
                              <circle cx={mx} cy={my} r="4.5" fill="var(--c-warn)" stroke="var(--c-panel)" strokeWidth="1.5" />
                            </>
                          );
                        })()}
                      </svg>
                    )}
                  </div>

                  {/* Key Readouts Strip */}
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 8, marginTop: 10 }}>
                    <div className="ro">
                      <div className="ro-k">峰值实测增益 (±u_c)</div>
                      <div className="ro-v num" style={{ fontSize: 13.5, color: 'var(--c-beam)' }}>
                        {ffSweep.peakMeasuredGainDbi.toFixed(2)} ± {budget.combinedDb.toFixed(2)} dBi
                      </div>
                    </div>
                    <div className="ro">
                      <div className="ro-k">当前转台读数 ({turntableDeg.toFixed(0)}°)</div>
                      <div className="ro-v num" style={{ fontSize: 13.5, color: 'var(--c-ink)' }}>
                        {liveSample.measuredDb.toFixed(1)} dB
                      </div>
                    </div>
                    <div className="ro">
                      <div className="ro-k">反射波纹峰峰值</div>
                      <div className="ro-v num" style={{ fontSize: 13.5 }}>
                        {ffSweep.ripple.peakToPeakDb.toFixed(2)} dB
                      </div>
                    </div>
                  </div>
                </div>

                {/* Right: RSS Uncertainty Budget + P10 Dual-Algorithm ReconcileCard */}
                <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                  <div
                    style={{
                      background: 'var(--c-bg2)',
                      border: '1px solid var(--c-rule)',
                      borderRadius: 10,
                      padding: 12,
                    }}
                  >
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
                      <span style={{ fontSize: 12.5, fontWeight: 600, color: 'var(--c-ink)' }}>
                        合成测量不确定度预算（RSS 均方根）
                      </span>
                      <span className="num" style={{ fontSize: 12, fontWeight: 600, color: 'var(--c-beam)' }}>
                        u_c = ±{budget.combinedDb.toFixed(2)} dB (k=2: ±{budget.expandedK2Db.toFixed(2)})
                      </span>
                    </div>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 7 }}>
                      {budget.contributions.map((c) => (
                        <div
                          key={c.id}
                          style={{
                            display: 'grid',
                            gridTemplateColumns: '1fr 64px 52px',
                            alignItems: 'center',
                            gap: 8,
                            fontSize: 11.5,
                          }}
                        >
                          <span style={{ color: 'var(--c-ink2)' }}>{c.label}</span>
                          <div style={{ height: 5, background: 'var(--c-rule)', borderRadius: 3, overflow: 'hidden' }}>
                            <div
                              style={{
                                width: `${Math.min(100, c.varianceSharePct)}%`,
                                height: '100%',
                                background: c.varianceSharePct > 42 ? 'var(--c-warn)' : 'var(--c-beam)',
                              }}
                            />
                          </div>
                          <span className="num" style={{ textAlign: 'right', color: 'var(--c-ink)' }}>
                            ±{c.sigmaDb.toFixed(2)}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>

                  <ReconcileCard
                    title="有限距离方向图核验（P10：口径 FFT 二次相位 vs 16 元精确球面波）"
                    leftLabel="算法 A：口径 FFT + 二次相位"
                    leftValue={`增益跌落 ${p10Reconcile.pathABias.toFixed(3)} dB`}
                    leftSub={`R / (2D²/λ) = ${p10Reconcile.rangeRatio.toFixed(2)}`}
                    rightLabel="算法 B：精确球面波逐元叠加"
                    rightValue={`增益跌落 ${p10Reconcile.pathBBias.toFixed(3)} dB`}
                    rightSub="无菲涅耳近似"
                    matches={p10Reconcile.gainBiasDiff < 0.08}
                    deltaText={`|Δ| = ${p10Reconcile.gainBiasDiff.toFixed(3)} dB`}
                    mismatchTitle="测距过近时为何两种算法开始分歧？"
                    mismatchReason="当 R 逼近口径本身尺寸时，球面波距离展开的四次相位项与 1/r_n 幅度扩散项不可忽略，二次相位近似偏离精确球面波和。"
                    matchNote="在菲涅耳区至远场边界附近，两种算法给出的增益跌落误差高度一致。"
                  />
                </div>
              </div>
            </div>
          </>
        ) : (
          /* ============================================================ */
          /* SYSTEM 2: PLANAR NEAR-FIELD MEASUREMENT SYSTEM               */
          /* ============================================================ */
          <>
            <div className="sb-ctrl" style={{ display: 'flex', flexWrap: 'wrap', gap: 6, alignItems: 'center' }}>
              <span style={{ fontSize: 12, fontWeight: 600, color: 'var(--c-ink2)' }}>待测口径</span>
              {(
                [
                  ['uniform_sq', '均匀方口径'],
                  ['cosine_sq', '余弦锥削阵'],
                  ['circ_dish', '圆抛物面碟'],
                ] as const
              ).map(([id, label]) => (
                <button
                  key={id}
                  type="button"
                  className={`ibtn sm${nfAutPreset === id ? ' on' : ''}`}
                  onClick={() => setNfAutPreset(id)}
                >
                  {label}
                </button>
              ))}

              <span style={{ fontSize: 12, color: 'var(--c-ink2)', marginLeft: 6 }}>步长 Δ</span>
              {[0.25, 0.5, 0.75, 1.0].map((sp) => (
                <button
                  key={sp}
                  type="button"
                  aria-label={`采样步长 ${sp} 波长`}
                  className={`ibtn sm${Math.abs(spacingLambda - sp) < 0.01 ? ' on' : ''}`}
                  onClick={() => setSpacingLambda(sp)}
                >
                  {sp}λ
                </button>
              ))}

              <button
                type="button"
                aria-label="触发欠采样混叠假瓣"
                className="ibtn sm"
                style={{
                  borderColor: 'var(--c-warn)',
                  color: spacingLambda > 0.5 ? '#fff' : 'var(--c-warn)',
                  background: spacingLambda > 0.5 ? 'var(--c-warn)' : 'transparent',
                }}
                onClick={() => setSpacingLambda(1.0)}
              >
                <AlertTriangle size={12} />
                Δ = 1.0λ 触发混叠假瓣
              </button>

              <button
                type="button"
                className="ibtn sm"
                style={{
                  marginLeft: 'auto',
                  background: isNfScanning ? 'var(--c-warn)' : 'var(--c-beam)',
                  color: '#fff',
                  borderColor: 'transparent',
                }}
                onClick={handleToggleNfScan}
              >
                {isNfScanning ? <Pause size={12} /> : <Play size={12} />}
                {isNfScanning ? '暂停探头扫描' : '演示 XY 扫描架逐点采集'}
              </button>
            </div>

            <div className="sb-b" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
              {nfSim.aliased && (
                <div
                  role="alert"
                  style={{
                    padding: '9px 12px',
                    borderRadius: 8,
                    border: '1px solid var(--c-warn)',
                    background: 'color-mix(in srgb, var(--c-warn) 9%, var(--c-panel))',
                    color: 'var(--c-warn)',
                    fontSize: 12.5,
                    fontWeight: 600,
                  }}
                >
                  空间欠采样混叠警告：当前探头步长 Δ = {spacingLambda}λ &gt; λ/2，平面波谱在可见空间内发生周期折返，2D FFT 远场出现虚假栅瓣！
                </div>
              )}

              {/* Full-Width Interactive 3D Near-Field Chamber Viewport */}
              <NearFieldChamber3DViewport
                autPreset={nfAutPreset}
                daLambda={daLambda}
                probeDistLambda={probeDistLambda}
                scanLambda={scanLambda}
                validAngleDeg={nfSim.validAngleDeg}
                crossPol={nfCrossPol}
                gantry={gantry}
                nfAmp={nfSim.nfAmp}
                isScanning={isNfScanning}
              />

              {/* Near-Field Sliders & Probe Channel Controls */}
              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))',
                  gap: 12,
                  padding: '12px 14px',
                  borderRadius: 10,
                  background: 'var(--c-bg2)',
                  border: '1px solid var(--c-rule)',
                }}
              >
                <label className="ctrl-item">
                  <div className="ctrl-top">
                    <span>扫描架进度（可拖动回放）</span>
                    <span className="num" style={{ color: 'var(--c-beam)' }}>
                      {(nfProgress * 100).toFixed(0)}% ({gantry.scannedCells}/{gantry.totalCells})
                    </span>
                  </div>
                  <input
                    type="range"
                    min={0.02}
                    max={1}
                    step={0.01}
                    value={nfProgress}
                    onChange={(e) => {
                      setIsNfScanning(false);
                      setNfProgress(Number(e.target.value));
                    }}
                  />
                </label>

                <label className="ctrl-item">
                  <div className="ctrl-top">
                    <span>探头扫描面距离 z₀ / λ</span>
                    <span className="num">{probeDistLambda}λ</span>
                  </div>
                  <input
                    type="range"
                    min={2}
                    max={8}
                    step={0.5}
                    value={probeDistLambda}
                    onChange={(e) => setProbeDistLambda(Number(e.target.value))}
                  />
                </label>

                <label className="ctrl-item">
                  <div className="ctrl-top">
                    <span>扫描面边长 L / λ（有效角 ±{nfSim.validAngleDeg.toFixed(1)}°）</span>
                    <span className="num">{scanLambda}λ</span>
                  </div>
                  <input
                    type="range"
                    min={8}
                    max={28}
                    step={1}
                    value={scanLambda}
                    onChange={(e) => setScanLambda(Number(e.target.value))}
                  />
                </label>

                <label className="ctrl-item">
                  <div className="ctrl-top">
                    <span>待测口径尺寸 D_a / λ</span>
                    <span className="num">{daLambda}λ</span>
                  </div>
                  <input
                    type="range"
                    min={4}
                    max={12}
                    step={1}
                    value={daLambda}
                    onChange={(e) => setDaLambda(Number(e.target.value))}
                  />
                </label>

                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, alignItems: 'center' }}>
                  <button
                    type="button"
                    className={`ibtn sm${!nfCrossPol ? ' on' : ''}`}
                    onClick={() => setNfCrossPol(false)}
                  >
                    同极化探头
                  </button>
                  <button
                    type="button"
                    className={`ibtn sm${nfCrossPol ? ' on' : ''}`}
                    onClick={() => setNfCrossPol(true)}
                  >
                    交叉极化 (旋转90°)
                  </button>
                  <button
                    type="button"
                    className={`ibtn sm${edgeWindow ? ' on' : ''}`}
                    onClick={() => setEdgeWindow((w) => !w)}
                  >
                    边缘余弦窗：{edgeWindow ? '开' : '关'}
                  </button>
                </div>
              </div>

              {/* Bottom 2-Column: Progressive 2D Complex Near-Field Map + 2D FFT Transformed Pattern */}
              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(auto-fit, minmax(290px, 1fr))',
                  gap: 14,
                }}
              >
                {/* Left: 2D Near-Field Complex Heatmap */}
                <div
                  style={{
                    background: 'var(--c-bg2)',
                    border: '1px solid var(--c-rule)',
                    borderRadius: 10,
                    padding: 12,
                  }}
                >
                  <div
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      gap: 6,
                      marginBottom: 8,
                    }}
                  >
                    <span style={{ fontSize: 12.5, fontWeight: 600, color: 'var(--c-ink)' }}>
                      z₀ = {probeDistLambda}λ 近场复电场平面
                    </span>
                    <div style={{ display: 'flex', gap: 4 }}>
                      <button
                        type="button"
                        className={`ibtn sm${nfMapMode === 'amp' ? ' on' : ''}`}
                        onClick={() => setNfMapMode('amp')}
                      >
                        幅度 |E|
                      </button>
                      <button
                        type="button"
                        className={`ibtn sm${nfMapMode === 'phase' ? ' on' : ''}`}
                        onClick={() => setNfMapMode('phase')}
                      >
                        相位 ∠E
                      </button>
                    </div>
                  </div>

                  <svg
                    viewBox="0 0 224 224"
                    style={{ width: '100%', maxWidth: 238, height: 'auto', display: 'block', margin: '0 auto', borderRadius: 6, background: '#0e171c' }}
                  >
                    {Array.from({ length: nfSim.nfMapSize * nfSim.nfMapSize }, (_, idx) => {
                      const mx = idx % nfSim.nfMapSize;
                      const my = Math.floor(idx / nfSim.nfMapSize);
                      const cell = 224 / nfSim.nfMapSize;
                      const visited = gantry.visitedMask[idx] === 1;
                      if (!visited) {
                        return (
                          <rect
                            key={idx}
                            x={mx * cell}
                            y={my * cell}
                            width={cell}
                            height={cell}
                            fill="#111d24"
                            stroke="#1a2c35"
                            strokeWidth="0.3"
                          />
                        );
                      }
                      const amp = nfSim.nfAmp[idx] * (nfCrossPol ? 0.35 : 1);
                      const fill =
                        nfMapMode === 'amp'
                          ? 'var(--c-beam)'
                          : phaseColor(nfSim.nfPhaseRad[idx]);
                      const opacity =
                        nfMapMode === 'amp'
                          ? Math.max(0.08, Math.pow(amp, 0.65) * 0.96)
                          : Math.max(0.18, Math.pow(amp, 0.45) * 0.92);
                      return (
                        <rect
                          key={idx}
                          x={mx * cell}
                          y={my * cell}
                          width={cell + 0.35}
                          height={cell + 0.35}
                          fill={fill}
                          opacity={opacity}
                        />
                      );
                    })}

                    {/* Aperture & Scan Plane Overlays + Live Probe Crosshair */}
                    {(() => {
                      const apPx = (daLambda / 32) * 224;
                      const scPx = Math.min(222, (scanLambda / 32) * 224);
                      const cell = 224 / nfSim.nfMapSize;
                      const px = (gantry.probeGridX + 0.5) * cell;
                      const py = (gantry.probeGridY + 0.5) * cell;
                      return (
                        <>
                          <rect
                            x={112 - apPx / 2}
                            y={112 - apPx / 2}
                            width={apPx}
                            height={apPx}
                            fill="none"
                            stroke="#f8fafc"
                            strokeWidth="1.2"
                            strokeDasharray="3 2"
                          />
                          <rect
                            x={112 - scPx / 2}
                            y={112 - scPx / 2}
                            width={scPx}
                            height={scPx}
                            fill="none"
                            stroke="#f97316"
                            strokeWidth="1.8"
                          />
                          {/* Active probe crosshair */}
                          <line x1={px - 7} y1={py} x2={px + 7} y2={py} stroke="#fbbf24" strokeWidth="1.3" />
                          <line x1={px} y1={py - 7} x2={px} y2={py + 7} stroke="#fbbf24" strokeWidth="1.3" />
                          <circle cx={px} cy={py} r="2.6" fill="#fbbf24" />
                        </>
                      );
                    })()}
                  </svg>

                  {/* G-12 Engineering Scan Planner */}
                  <div
                    style={{
                      marginTop: 10,
                      padding: '8px 10px',
                      borderRadius: 8,
                      background: 'var(--c-panel)',
                      border: '1px solid var(--c-rule)',
                      fontSize: 11.5,
                    }}
                  >
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 4 }}>
                      <span style={{ fontWeight: 600, color: 'var(--c-ink)' }}>
                        工程扫码盘点（1.2 m 碟 @ 12 GHz, z₀=0.15 m）
                      </span>
                      <div style={{ display: 'flex', gap: 4 }}>
                        {[30, 45, 60].map((a) => (
                          <button
                            key={a}
                            type="button"
                            className={`ibtn sm${planAngleDeg === a ? ' on' : ''}`}
                            style={{ height: 22, padding: '0 6px', fontSize: 11 }}
                            onClick={() => setPlanAngleDeg(a)}
                          >
                            ±{a}°
                          </button>
                        ))}
                      </div>
                    </div>
                    <div className="num" style={{ color: 'var(--c-ink2)' }}>
                      扫描框 L = <strong>{g12Plan.scanSizeM.toFixed(3)} m</strong> · Δ = {g12Plan.spacingMm.toFixed(2)} mm · 点数{' '}
                      <strong>
                        {g12Plan.pointsPerAxis}×{g12Plan.pointsPerAxis} = {g12Plan.totalPoints.toLocaleString()}
                      </strong>
                    </div>
                  </div>
                </div>

                {/* Right: 2D FFT Transformed vs Direct Far-Field Cut */}
                <div
                  style={{
                    background: 'var(--c-bg2)',
                    border: '1px solid var(--c-rule)',
                    borderRadius: 10,
                    padding: 12,
                    display: 'flex',
                    flexDirection: 'column',
                    justifyContent: 'space-between',
                  }}
                >
                  <div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
                      <span style={{ fontSize: 12.5, fontWeight: 600, color: 'var(--c-ink)' }}>
                        2D FFT 变换远场（实线）vs 口径直接远场（虚线）
                      </span>
                      <span className="num" style={{ fontSize: 11, color: 'var(--c-beam)', fontWeight: 600 }}>
                        有效角 ±{nfSim.validAngleDeg.toFixed(1)}°
                      </span>
                    </div>

                    <svg viewBox="0 0 380 215" style={{ width: '100%', height: 'auto', display: 'block' }}>
                      {(() => {
                        const xOf = (deg: number) => 38 + ((deg + 80) / 160) * 328;
                        const yOf = (db: number) => 16 + ((-Math.max(-55, Math.min(2, db))) / 57) * 174;
                        const dirPath = nfSim.anglesDeg
                          .map((d, i) => `${i === 0 ? 'M' : 'L'}${xOf(d).toFixed(1)},${yOf(nfSim.directFarFieldDb[i]).toFixed(1)}`)
                          .join(' ');
                        const trPath = nfSim.anglesDeg
                          .map((d, i) => `${i === 0 ? 'M' : 'L'}${xOf(d).toFixed(1)},${yOf(nfSim.transformedFarFieldDb[i]).toFixed(1)}`)
                          .join(' ');
                        const vClamped = Math.min(80, nfSim.validAngleDeg);
                        return (
                          <>
                            <rect
                              x={xOf(-80)}
                              y="16"
                              width={Math.max(0, xOf(-vClamped) - xOf(-80))}
                              height="174"
                              fill="var(--c-ink3)"
                              opacity="0.11"
                            />
                            <rect
                              x={xOf(vClamped)}
                              y="16"
                              width={Math.max(0, xOf(80) - xOf(vClamped))}
                              height="174"
                              fill="var(--c-ink3)"
                              opacity="0.11"
                            />
                            {[0, -10, -20, -30, -40, -50].map((db) => (
                              <g key={db}>
                                <line x1="38" y1={yOf(db)} x2="366" y2={yOf(db)} stroke="var(--c-rule)" strokeWidth="0.8" />
                                <text x="33" y={yOf(db) + 3} textAnchor="end" fontSize="9" fill="var(--c-ink3)" fontFamily="var(--font-mono)">
                                  {db}
                                </text>
                              </g>
                            ))}
                            {[-80, -60, -40, -20, 0, 20, 40, 60, 80].map((deg) => (
                              <text key={deg} x={xOf(deg)} y="206" textAnchor="middle" fontSize="9" fill="var(--c-ink3)" fontFamily="var(--font-mono)">
                                {deg}°
                              </text>
                            ))}
                            <line x1={xOf(-vClamped)} y1="16" x2={xOf(-vClamped)} y2="190" stroke="var(--c-warn)" strokeWidth="1.2" strokeDasharray="3 2" />
                            <line x1={xOf(vClamped)} y1="16" x2={xOf(vClamped)} y2="190" stroke="var(--c-warn)" strokeWidth="1.2" strokeDasharray="3 2" />
                            <text x={Math.min(308, xOf(vClamped) + 4)} y="30" fontSize="8.5" fill="var(--c-ink3)" fontFamily="var(--font-sans)">
                              截断外不可信
                            </text>
                            <path d={dirPath} fill="none" stroke="var(--c-ink3)" strokeWidth="1.4" strokeDasharray="4 3" />
                            <path
                              d={trPath}
                              fill="none"
                              stroke={nfSim.aliased ? 'var(--c-warn)' : 'var(--c-beam)'}
                              strokeWidth="2.1"
                            />
                          </>
                        );
                      })()}
                    </svg>
                  </div>

                  <ReconcileCard
                    title="近远场变换核验（2D FFT 平面波谱 vs 口径直接远场）"
                    leftLabel="近场 2D FFT 变换远场"
                    leftValue={`±${nfSim.validAngleDeg.toFixed(1)}° 内`}
                    leftSub={`步长 ${spacingLambda}λ · ${nfSim.samplePointsPerAxis}² 采样`}
                    rightLabel="直接远场基准最大偏差"
                    rightValue={`${nfSim.maxDevInValidAngleDb.toFixed(2)} dB`}
                    rightSub="统计范围：−30 dB 以上主副瓣"
                    matches={nfffMatches}
                    deltaText={nfffMatches ? '有效角内吻合' : nfSim.aliased ? '欠采样混叠失真' : '扫描框截断误差大'}
                    mismatchTitle="为什么变换远场与真实远场对不上？"
                    mismatchReason={
                      nfSim.aliased
                        ? `采样步长 Δ = ${spacingLambda}λ 超过了奈奎斯特上限 λ/2，高频平面波谱混叠进主波束与副瓣区域，导致方向图严重畸变。`
                        : `扫描面边长 L = ${scanLambda}λ 相对口径 D_a = ${daLambda}λ 过窄，边缘场强尚未衰减完毕即被硬截断，产生额外旁瓣误差。`
                    }
                    matchNote="满足 Δ ≤ λ/2 且扫描框留出足够裕量时，仅需在数个波长近处扫描即可用 2D FFT 精确重构远场方向图。"
                  />
                </div>
              </div>
            </div>
          </>
        )}
      </div>
    </MathProse>
  );
}
