import React, { useEffect, useMemo, useRef, useState } from 'react';
import { LabExpand } from '../ch04/LabExpand.tsx';
import { StreetLab } from '../../chapters/ch09/StreetWalk.tsx';
import { DesignActions, useRouteDesign } from '../../chapters/ch09/SharedDesign.tsx';
import { cell, observe, street } from '../../chapters/ch09/road.ts';
import { propFsplDb } from '../../kernel/propGround/fspl.ts';
import { Layers } from 'lucide-react';
import {
  localSlopeDbPerDec,
  sampleHeightGain,
  sampleTwoRayCurve,
  type PolarizationId,
} from '../../kernel/propGround/tworay.ts';
import type { GroundPresetId } from '../../kernel/propGround/groundrefl.ts';
import { RayScene, type RayPathItem } from './TerrainProfile.tsx';
import type { GroundBudgetSlot } from './LinkBudgetWaterfall.tsx';
import { MathProse } from '../RichText.tsx';

export interface S5ExternalPreset {
  freqMhz?: number;
  ht?: number;
  hr?: number;
  dM?: number;
  groundId?: GroundPresetId;
  pol?: PolarizationId;
  sigmaHM?: number;
  reflection?: boolean;
  sphericalCorrection?: boolean;
  epsR?: number;
  sigma?: number;
  suburban?: boolean;
  scanMode?: 'street' | 'distance' | 'height';
  nonce?: number;
}

interface S5TwoRayCliffProps {
  externalPreset?: S5ExternalPreset | null;
  onWriteBudget: (slot: GroundBudgetSlot) => void;
  onGateG3?: (checks: boolean[]) => void;
}

const GROUND_OPTIONS: Array<{ id: GroundPresetId; label: string }> = [
  { id: 'ideal_grazing', label: '理想掠射 Γ=−1' },
  { id: 'average', label: '中等地面' },
  { id: 'wet', label: '湿地' },
  { id: 'sea', label: '海面' },
  { id: 'dry', label: '干地' },
];

export function S5TwoRayCliff({ externalPreset, onWriteBudget, onGateG3 }: S5TwoRayCliffProps) {
  const { draft, patch } = useRouteDesign('W2');
  const { freqMhz, ht, hr, dM, groundId, pol, sigmaHM, sphericalCorrection, reflection, epsR, sigma } = draft;
  const logD = Math.log10(dM);
  const [scanMode, setScanMode] = useState<'street' | 'distance' | 'height'>('street');
  const [tuning, setTuning] = useState(() => typeof window === 'undefined' || window.innerWidth > 720);
  const [showApprox, setShowApprox] = useState(false);
  const setHr = (hr: number) => patch({ hr });
  const [justWritten, setJustWritten] = useState(false);
  const sceneRef = useRef<SVGSVGElement | null>(null);
  const draggingRef = useRef(false);

  useEffect(() => {
    if (!externalPreset) return;
    const { nonce, scanMode: view, ...raw } = externalPreset;
    const incoming = Object.fromEntries(Object.entries(raw).filter(([, v]) => v !== undefined));
    patch({
      reflection: true,
      suburban: false,
      sphericalCorrection: false,
      sigmaHM: 0,
      epsR: undefined,
      sigma: undefined,
      ...incoming,
    });
    setScanMode(view ?? 'distance');
    setTuning(true);
  }, [externalPreset, patch]);

  const freqHz = freqMhz * 1e6;
  const { ray: active, lossDb, deltaDb } = observe(draft);

  const slope = useMemo(
    () =>
      localSlopeDbPerDec({
        dM,
        htM: ht,
        hrM: hr,
        freqHz,
        groundId,
        epsR,
        sigma,
        pol,
        sigmaHM,
        sphericalCorrection,
      }),
    [dM, ht, hr, freqHz, groundId, epsR, sigma, pol, sigmaHM, sphericalCorrection],
  );

  // Gate G3: 900 MHz, ht=30, hr=1.5, d in [500, 580] m (breakpoint 断点 = 540.4 m)
  useEffect(() => {
    const scenario = reflection && groundId === 'ideal_grazing' && !sphericalCorrection &&
      Math.abs(freqMhz - 900) < 0.1 &&
      Math.abs(ht - 30) < 0.05 &&
      Math.abs(hr - 1.5) < 0.005;
    onGateG3?.([scenario, scenario && dM >= 500 && dM <= 580]);
  }, [freqMhz, ht, hr, dM, onGateG3, reflection, groundId, sphericalCorrection]);

  const distCurve = useMemo(
    () =>
      sampleTwoRayCurve({
        dMinM: 10,
        dMaxM: 30000,
        htM: ht,
        hrM: hr,
        freqHz,
        groundId,
        epsR,
        sigma,
        pol,
        sigmaHM,
        sphericalCorrection,
        points: 1100,
      }),
    [ht, hr, freqHz, groundId, epsR, sigma, pol, sigmaHM, sphericalCorrection],
  );

  const heightCurve = useMemo(
    () =>
      sampleHeightGain({
        dM,
        htM: ht,
        freqHz,
        groundId,
        epsR,
        sigma,
        pol,
        sigmaHM,
        sphericalCorrection,
        hrMinM: 0.4,
        hrMaxM: 12,
        points: 320,
      }),
    [dM, ht, freqHz, groundId, epsR, sigma, pol, sigmaHM, sphericalCorrection],
  );

  // Upper Ray Scene SVG
  const sW = 960;
  const sH = 195;
  const sPadL = 56;
  const sPadR = 56;
  const sPadT = 22;
  const sPadB = 22;
  const sPlotW = sW - sPadL - sPadR;
  const sPlotH = sH - sPadT - sPadB;
  const sceneYMin = -Math.max(ht * 1.15, 22);
  const sceneYMax = Math.max(ht * 1.25, hr * 1.5, 40);

  // Map horizontal coordinate [0, dM] onto [0, sPlotW]
  const toScene = (xM: number, hM: number): [number, number] => [
    sPadL + (xM / Math.max(10, dM)) * sPlotW,
    sPadT + sPlotH * (1 - (hM - sceneYMin) / (sceneYMax - sceneYMin)),
  ];

  const sceneExag = Math.max(1, Math.round(sPlotH / (sceneYMax - sceneYMin) / (sPlotW / Math.max(10, dM))));

  const sceneRays: RayPathItem[] = [
    {
      points: [
        [0, ht],
        [dM, hr],
      ],
      kind: 'direct',
      label: `r₁=${active.r1M.toFixed(1)}m`,
    },
    {
      points: [
        [0, ht],
        [active.reflectionXM, 0],
        [dM, hr],
      ],
      kind: 'reflected',
      markerPoint: { x: active.reflectionXM, h: 0, text: `ψ=${active.psiDeg.toFixed(2)}°` },
    },
  ];

  // Drag mobile height vertically on scene
  const handleSceneMove = (e: React.PointerEvent<SVGSVGElement>) => {
    if (!draggingRef.current || !sceneRef.current) return;
    const rect = sceneRef.current.getBoundingClientRect();
    const sy = ((e.clientY - rect.top) / rect.height) * sH;
    const hVal = sceneYMin + (1 - (sy - sPadT) / sPlotH) * (sceneYMax - sceneYMin);
    setHr(Math.max(0.5, Math.min(20, Math.round(hVal * 10) / 10)));
  };

  // Lower Plot SVG (Distance scan or Height scan)
  const pW = 960;
  const pH = 265;
  const pPadL = 56;
  const pPadR = 26;
  const pPadT = 18;
  const pPadB = 34;
  const pPlotW = pW - pPadL - pPadR;
  const pPlotH = pH - pPadT - pPadB;

  // Distance scan mappings (Loss axis: higher loss = lower on plot so curve drops off a cliff!)
  const lMin = 50;
  const lMax = 185;
  const xForDist = (d: number) =>
    pPadL + ((Math.log10(Math.max(10, Math.min(30000, d))) - 1) / (Math.log10(30000) - 1)) * pPlotW;
  const yForLoss = (db: number) =>
    pPadT + ((Math.max(lMin, Math.min(lMax, db)) - lMin) / (lMax - lMin)) * pPlotH;

  const exactLossPath = useMemo(() => {
    const pts: string[] = [];
    for (let i = 0; i < distCurve.dM.length; i++) {
      const sx = xForDist(distCurve.dM[i]);
      const sy = yForLoss(
        reflection ? distCurve.lossDb[i] : propFsplDb(freqHz, Math.hypot(distCurve.dM[i], ht - hr)),
      );
      pts.push(`${i === 0 ? 'M' : 'L'}${sx.toFixed(1)},${sy.toFixed(1)}`);
    }
    return pts.join(' ');
  }, [distCurve, reflection, freqHz, ht, hr]);

  const approxLossPath = useMemo(() => {
    if (!showApprox) return '';
    return distCurve.dM
      .map(
        (d, i) =>
          `${i === 0 ? 'M' : 'L'}${xForDist(d).toFixed(1)},${yForLoss(distCurve.approxLossDb[i]).toFixed(1)}`,
      )
      .join(' ');
  }, [distCurve, showApprox]);

  const fsplLine = useMemo(() => {
    const i0 = 0;
    const i1 = distCurve.dM.length - 1;
    return `M${xForDist(distCurve.dM[i0]).toFixed(1)},${yForLoss(distCurve.fsplArr[i0]).toFixed(1)} L${xForDist(distCurve.dM[i1]).toFixed(1)},${yForLoss(distCurve.fsplArr[i1]).toFixed(1)}`;
  }, [distCurve]);

  const d4Line = useMemo(() => {
    // Draw d^4 asymptote from 0.4 * 断点 to 30 km
    const pts: string[] = [];
    for (let i = 0; i < distCurve.dM.length; i += 8) {
      if (distCurve.dM[i] < Math.max(10, active.breakpointM * 0.4)) continue;
      pts.push(
        `${pts.length === 0 ? 'M' : 'L'}${xForDist(distCurve.dM[i]).toFixed(1)},${yForLoss(distCurve.d4Arr[i]).toFixed(1)}`,
      );
    }
    return pts.join(' ');
  }, [distCurve, active.breakpointM]);

  // Envelope band in dense interference zone (d < 0.35 * 断点)
  const envBandPath = useMemo(() => {
    const boundary = distCurve.dM.findIndex((d) => d >= active.breakpointM * 0.35);
    const idxEnd = boundary < 0 ? distCurve.dM.length - 1 : boundary;
    if (idxEnd < 10) return '';
    const top: string[] = [];
    const bot: string[] = [];
    for (let i = 0; i <= idxEnd; i += 4) {
      top.push(
        `${i === 0 ? 'M' : 'L'}${xForDist(distCurve.dM[i]).toFixed(1)},${yForLoss(distCurve.upperEnvDb[i]).toFixed(1)}`,
      );
    }
    for (let i = idxEnd; i >= 0; i -= 4) {
      bot.push(`L${xForDist(distCurve.dM[i]).toFixed(1)},${yForLoss(distCurve.lowerEnvDb[i]).toFixed(1)}`);
    }
    return top.join(' ') + ' ' + bot.join(' ') + ' Z';
  }, [distCurve, active.breakpointM]);

  // Height scan mappings
  const xForHr = (h: number) => pPadL + ((h - 0.4) / (12 - 0.4)) * pPlotW;
  const yForRelGain = (gDb: number) => pPadT + ((10 - Math.max(-35, Math.min(10, gDb))) / 45) * pPlotH;

  const heightGainPath = useMemo(
    () =>
      heightCurve.hrArr
        .map(
          (h, i) =>
            `${i === 0 ? 'M' : 'L'}${xForHr(h).toFixed(1)},${yForRelGain(reflection ? heightCurve.relGainDb[i] : active.fsplDb - propFsplDb(freqHz, Math.hypot(dM, ht - h))).toFixed(1)}`,
        )
        .join(' '),
    [heightCurve, reflection, freqHz, dM, ht, active.fsplDb],
  );

  const handleWriteBudget = () => {
    // Signed contribution relative to FSPL: positive = constructive gain, negative = extra attenuation
    onWriteBudget({
      deltaDb,
      label: reflection ? '双径地面干涉修正' : '仅直达 · 斜距修正',
      modelName: !reflection
        ? '仅直达'
        : `双径模型（${GROUND_OPTIONS.find((g) => g.id === groundId)?.label ?? groundId} · ${pol.toUpperCase()}）`,
      sourceSandbox: 'S5',
      sourceAnchor: '#ch09-s5',
      snapshotSummary: `${freqMhz} MHz · d=${dM >= 1000 ? `${(dM / 1000).toFixed(2)} km` : `${dM.toFixed(2)} m`} · h=${ht}/${hr} m（断点=${active.breakpointM.toFixed(0)} m）`,
      snapshotParams: { ...draft, scanMode },
      fsplDb: active.fsplDb,
      linkTitle: `双径近地链路 · ${freqMhz} MHz · ${dM >= 1000 ? `${(dM / 1000).toFixed(2)} km` : `${dM.toFixed(2)} m`}`,
    });
    setJustWritten(true);
    setTimeout(() => setJustWritten(false), 1800);
  };

  const [, gY] = toScene(0, 0);
  const [txX, txY] = toScene(0, ht);
  const [imgX, imgY] = toScene(0, -ht);
  const [rxX, rxY] = toScene(dM, hr);

  return (
    <MathProse>
      <div className="sb sbx wide" data-no-math="true" id="ch09-s5">
        <div className="sb-h">
          <div className="sb-h-l">
            <span className="sb-tag">S5 · 旗舰</span>
            <span className="sb-title">沿街找深谷，再看远区覆盖</span>
          </div>
          <div className="sb-h-r">
            <LabExpand closeOn="[data-leave-lab]" />
            <button
              type="button"
              className={'ibtn sm' + (scanMode === 'street' ? ' on' : '')}
              onClick={() => setScanMode('street')}
            >
              街道与相量
            </button>
            <button
              type="button"
              className={`ibtn sm${scanMode === 'distance' ? ' on' : ''}`}
              onClick={() => {
                setScanMode('distance');
                setTuning(true);
              }}
            >
              距离扫描（双对数）
            </button>
            <button
              type="button"
              className={`ibtn sm${scanMode === 'height' ? ' on' : ''}`}
              onClick={() => {
                setScanMode('height');
                setTuning(true);
              }}
            >
              高度扫描（高度增益）
            </button>
            <button
              type="button"
              className={`ibtn sm${justWritten ? ' on' : ''}`}
              data-leave-lab
              onClick={handleWriteBudget}
            >
              <Layers size={13} />
              {justWritten ? '已写入链路预算 ✓' : '写入链路预算'}
            </button>
          </div>
        </div>

        <details className="r9-tuning" open={tuning} onToggle={(event) => setTuning(event.currentTarget.open)}>
          <summary>
            调整频率、塔高、极化和地面　{freqMhz.toFixed(0)} MHz · {pol.toUpperCase()}
          </summary>
          <div className="sb-ctrl" style={{ borderBottom: '1px solid var(--c-rule)' }}>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, width: '100%', alignItems: 'center' }}>
              {GROUND_OPTIONS.map((g) => (
                <button
                  key={g.id}
                  type="button"
                  className={`ibtn sm${groundId === g.id && epsR === undefined ? ' on' : ''}`}
                  onClick={() => patch({ groundId: g.id, epsR: undefined, sigma: undefined })}
                >
                  {g.label}
                </button>
              ))}
              {epsR !== undefined && (
                <span>
                  自定地面 εᵣ = {epsR}，σ = {sigma?.toPrecision(3)} S/m
                </span>
              )}
              <span style={{ width: 1, height: 18, background: 'var(--c-rule2)', margin: '0 4px' }} />
              <button
                type="button"
                className={`ibtn sm${pol === 'v' ? ' on' : ''}`}
                onClick={() => patch({ pol: 'v' })}
              >
                垂直极化 V
              </button>
              <button
                type="button"
                className={`ibtn sm${pol === 'h' ? ' on' : ''}`}
                onClick={() => patch({ pol: 'h' })}
              >
                水平极化 H
              </button>
              {scanMode !== 'street' && (
                <button type="button" className="ibtn sm" onClick={() => patch({ reflection: !reflection })}>
                  {reflection ? '关闭地面反射' : '恢复地面反射'}
                </button>
              )}
              {scanMode === 'distance' && reflection && (
                <button
                  type="button"
                  className={`ibtn sm${showApprox ? ' on' : ''}`}
                  onClick={() => setShowApprox((v) => !v)}
                >
                  A4 近似虚线
                </button>
              )}
              <button
                type="button"
                className={`ibtn sm${sphericalCorrection ? ' on' : ''}`}
                onClick={() => patch({ sphericalCorrection: !sphericalCorrection })}
              >
                球面发散因子 D
              </button>
              <button
                type="button"
                className="ibtn sm ghost"
                onClick={() => {
                  patch(cell);
                  setScanMode('distance');
                  setShowApprox(false);
                }}
              >
                重置 900 MHz 蜂窝场景
              </button>
              {scanMode !== 'street' && (
                <button
                  type="button"
                  className="ibtn sm"
                  onClick={() => {
                    patch(street);
                    setScanMode('street');
                  }}
                >
                  街道 B 点
                </button>
              )}
              {scanMode === 'distance' && (
                <button type="button" className="ibtn sm" onClick={() => patch({ dM: 5000 })}>
                  移至 5 km
                </button>
              )}
            </div>
          </div>

          <div className="sb-ctrl">
            <div className="ctrl-item">
              <div className="ctrl-top">
                <span>工作频率 f</span>
                <span className="num">
                  {freqMhz >= 1000 ? `${(freqMhz / 1000).toFixed(2)} GHz` : `${freqMhz.toFixed(0)} MHz`}
                </span>
              </div>
              <input
                aria-label="工作频率 MHz"
                type="range"
                min={100}
                max={6000}
                step={1}
                value={freqMhz}
                onChange={(e) => patch({ freqMhz: Number(e.target.value) })}
              />
            </div>

            <div className="ctrl-item">
              <div className="ctrl-top">
                <span>发射塔高 hₜ</span>
                <span className="num">{ht.toFixed(1)} m</span>
              </div>
              <input
                aria-label="发射塔高 m"
                type="range"
                min={2}
                max={100}
                step={1}
                value={ht}
                onChange={(e) => patch({ ht: Number(e.target.value) })}
              />
            </div>

            <div className="ctrl-item">
              <div className="ctrl-top">
                <span>接收高度 hᵣ</span>
                <span className="num">{hr.toFixed(2)} m</span>
              </div>
              <input
                aria-label="接收高度 m"
                type="range"
                min={0.5}
                max={20}
                step={0.01}
                value={hr}
                onChange={(e) => setHr(Number(e.target.value))}
              />
            </div>

            <div className="ctrl-item">
              <div className="ctrl-top">
                <span>水平距离 d</span>
                <span className="num">
                  {dM >= 1000 ? `${(dM / 1000).toFixed(2)} km` : `${dM.toFixed(2)} m`}
                </span>
              </div>
              <input
                aria-label="水平距离对数"
                type="range"
                min={1}
                max={Math.log10(30000)}
                step={0.001}
                value={logD}
                onChange={(e) => patch({ dM: Math.min(30000, +(10 ** Number(e.target.value)).toFixed(2)) })}
              />
            </div>

            <div className="ctrl-item">
              <div className="ctrl-top">
                <span>粗糙度 σₕ</span>
                <span className="num">{sigmaHM.toFixed(2)} m</span>
              </div>
              <input
                aria-label="地面粗糙度 m"
                type="range"
                min={0}
                max={1.0}
                step={0.01}
                value={sigmaHM}
                onChange={(e) => patch({ sigmaHM: Number(e.target.value) })}
              />
            </div>
          </div>
        </details>
        {scanMode === 'street' && <StreetLab />}
        <div className="sb-b" style={{ padding: 14 }}>
          {scanMode !== 'street' && (
            <div className="r9-scroll">
              {/* Upper Geometric Ray Scene */}
              <svg
                ref={sceneRef}
                viewBox={`0 0 ${sW} ${sH}`}
                style={{
                  width: '100%',
                  height: 'auto',
                  display: 'block',
                  background: 'var(--c-paper)',
                  borderRadius: 6,
                  border: '1px solid var(--c-rule)',
                  touchAction: 'none',
                }}
                onPointerMove={handleSceneMove}
                onPointerUp={() => {
                  draggingRef.current = false;
                }}
                onPointerLeave={() => {
                  draggingRef.current = false;
                }}
                role="img"
                aria-label={`双径直射与镜面反射射线几何图（纵向夸张 ×${sceneExag}）`}
              >
                {/* Ground fill */}
                <rect
                  x={sPadL}
                  y={gY}
                  width={sPlotW}
                  height={sH - gY - 4}
                  fill="var(--c-medium-1)"
                  fillOpacity="0.45"
                />
                <line x1={sPadL} y1={gY} x2={sW - sPadR} y2={gY} stroke="var(--c-ink2)" strokeWidth="1.5" />

                {reflection && (
                  <g>
                    <line
                      x1={imgX}
                      y1={imgY}
                      x2={toScene(active.reflectionXM, 0)[0]}
                      y2={gY}
                      stroke="var(--c-ink3)"
                      strokeWidth="1"
                      strokeDasharray="3 3"
                    />
                    <line
                      x1={txX}
                      y1={gY}
                      x2={imgX}
                      y2={imgY}
                      stroke="var(--c-ink3)"
                      strokeWidth="1.2"
                      strokeDasharray="3 3"
                    />
                    <circle
                      cx={imgX}
                      cy={imgY}
                      r="4"
                      fill="var(--c-panel)"
                      stroke="var(--c-ink3)"
                      strokeWidth="1.5"
                    />
                    <text
                      x={imgX + 8}
                      y={Math.min(sH - 6, imgY + 4)}
                      fontSize="10"
                      fontFamily="var(--f-mono)"
                      fill="var(--c-ink3)"
                    >
                      镜像源 −hₜ
                    </text>
                  </g>
                )}
                <RayScene rays={reflection ? sceneRays : sceneRays.slice(0, 1)} toScreen={toScene} />

                {/* Tx Tower */}
                <line x1={txX} y1={gY} x2={txX} y2={txY} stroke="var(--c-ink)" strokeWidth="2.4" />
                <circle cx={txX} cy={txY} r="4.5" fill="var(--c-beam)" />
                <text
                  x={txX + 8}
                  y={txY + 4}
                  fontSize="10.5"
                  fontFamily="var(--f-mono)"
                  fontWeight="600"
                  fill="var(--c-ink)"
                >
                  基站 {ht} m
                </text>

                {/* Draggable Rx */}
                <line x1={rxX} y1={gY} x2={rxX} y2={rxY} stroke="var(--c-ink)" strokeWidth="2" />
                <circle
                  cx={rxX}
                  cy={rxY}
                  r="6.5"
                  fill="var(--c-amp)"
                  stroke="var(--c-panel)"
                  strokeWidth="2"
                  style={{ cursor: 'ns-resize' }}
                  onPointerDown={(e) => {
                    e.currentTarget.setPointerCapture(e.pointerId);
                    draggingRef.current = true;
                  }}
                />
                <text
                  x={rxX - 12}
                  y={Math.max(sPadT + 14, rxY - 14)}
                  textAnchor="end"
                  fontSize="10.5"
                  fontFamily="var(--f-mono)"
                  fontWeight="600"
                  fill="var(--c-ink)"
                  paintOrder="stroke"
                  stroke="var(--c-panel)"
                  strokeWidth="3"
                >
                  接收 {hr.toFixed(2)} m（可上下拖）
                </text>

                {/* Permanent Vertical Exaggeration Badge (Iron Rule #2) */}
                <g transform={`translate(${sW - sPadR - 165}, 8)`}>
                  <rect
                    x="0"
                    y="0"
                    width="158"
                    height="24"
                    rx="4"
                    fill="var(--c-panel)"
                    fillOpacity="0.92"
                    stroke="var(--c-rule2)"
                  />
                  <text
                    x="79"
                    y="15.5"
                    textAnchor="middle"
                    fontSize="10"
                    fontFamily="var(--f-mono)"
                    fontWeight="600"
                    fill="var(--c-ink)"
                  >
                    纵向夸张 ×{sceneExag} · d={dM >= 1000 ? `${(dM / 1000).toFixed(2)}km` : `${dM.toFixed(2)}m`}
                  </text>
                </g>
              </svg>

              {/* Lower Plot: Distance Scan OR Height Scan */}
              {scanMode === 'distance' ? (
                <svg
                  viewBox={`0 0 ${pW} ${pH}`}
                  style={{
                    width: '100%',
                    height: 'auto',
                    display: 'block',
                    marginTop: 10,
                    background: 'var(--c-paper)',
                    borderRadius: 6,
                    border: '1px solid var(--c-rule)',
                  }}
                  role="img"
                  aria-label="双径路径损耗随距离双对数变化曲线与远区 d^4 衰减特性"
                >
                  {/* Horizontal Loss grid */}
                  {[60, 80, 100, 120, 140, 160, 180].map((db) => {
                    const sy = yForLoss(db);
                    return (
                      <g key={db}>
                        <line
                          x1={pPadL}
                          y1={sy}
                          x2={pW - pPadR}
                          y2={sy}
                          stroke="var(--c-rule)"
                          strokeWidth="0.7"
                          strokeDasharray="3 3"
                        />
                        <text
                          x={pPadL - 6}
                          y={sy + 3.5}
                          textAnchor="end"
                          fontSize="10"
                          fontFamily="var(--f-mono)"
                          fill="var(--c-ink3)"
                        >
                          −{db}
                        </text>
                      </g>
                    );
                  })}

                  {/* Log Distance ticks */}
                  {[10, 30, 100, 300, 1000, 3000, 10000, 30000].map((d) => {
                    const sx = xForDist(d);
                    return (
                      <g key={d}>
                        <line
                          x1={sx}
                          y1={pPadT}
                          x2={sx}
                          y2={pH - pPadB}
                          stroke="var(--c-rule)"
                          strokeWidth="0.7"
                          strokeDasharray="2 4"
                        />
                        <text
                          x={sx}
                          y={pH - 12}
                          textAnchor="middle"
                          fontSize="10"
                          fontFamily="var(--f-mono)"
                          fill="var(--c-ink3)"
                        >
                          {d >= 1000 ? `${d / 1000} km` : `${d} m`}
                        </text>
                      </g>
                    );
                  })}

                  {/* Dense near-zone fringe envelope band */}
                  {reflection && envBandPath && (
                    <path d={envBandPath} fill="var(--c-beam)" fillOpacity="0.11" />
                  )}

                  {/* Breakpoint & Crossover vertical lines */}
                  {active.breakpointM >= 10 && active.breakpointM <= 30000 && (
                    <g>
                      <line
                        x1={xForDist(active.breakpointM)}
                        y1={pPadT}
                        x2={xForDist(active.breakpointM)}
                        y2={pH - pPadB}
                        stroke="var(--c-geom)"
                        strokeWidth="1.4"
                        strokeDasharray="5 3"
                      />
                      <text
                        x={xForDist(active.breakpointM) + 5}
                        y={pPadT + 13}
                        fontSize="10.5"
                        fontFamily="var(--f-mono)"
                        fontWeight="600"
                        fill="var(--c-geom)"
                      >
                        断点=
                        {active.breakpointM >= 1000
                          ? `${(active.breakpointM / 1000).toFixed(2)}km`
                          : `${active.breakpointM.toFixed(0)}m`}
                      </text>
                    </g>
                  )}

                  {/* FSPL & d^4 asymptotes */}
                  <path
                    d={fsplLine}
                    fill="none"
                    stroke="var(--c-ink3)"
                    strokeWidth="1.4"
                    strokeDasharray="6 4"
                  />
                  <path d={d4Line} fill="none" stroke="var(--c-warn)" strokeWidth="1.4" strokeDasharray="4 3" />

                  {/* Slope annotations in unobstructed zones */}
                  <g>
                    <text
                      x={xForDist(4500)}
                      y={yForLoss(92)}
                      fontSize="10"
                      fontFamily="var(--f-mono)"
                      fill="var(--c-ink3)"
                      paintOrder="stroke"
                      stroke="var(--c-paper)"
                      strokeWidth="3"
                    >
                      斜率 20 dB/十倍程（自由空间 d⁻²）
                    </text>
                    <text
                      x={xForDist(4500)}
                      y={Math.min(pH - pPadB - 8, yForLoss(158))}
                      fontSize="10"
                      fontFamily="var(--f-mono)"
                      fill="var(--c-warn)"
                      fontWeight="600"
                      paintOrder="stroke"
                      stroke="var(--c-paper)"
                      strokeWidth="3"
                    >
                      斜率 40 dB/十倍程（远区 d⁻⁴ 衰减区）
                    </text>
                  </g>

                  {/* Optional A4 approx dashed curve */}
                  {reflection && showApprox && (
                    <path
                      d={approxLossPath}
                      fill="none"
                      stroke="var(--c-phase)"
                      strokeWidth="1.3"
                      strokeDasharray="3 3"
                    />
                  )}

                  {/* Exact two-ray curve */}
                  <path d={exactLossPath} fill="none" stroke="var(--c-beam)" strokeWidth="1.9" />

                  {/* Current operating point */}
                  <line
                    x1={xForDist(dM)}
                    y1={pPadT}
                    x2={xForDist(dM)}
                    y2={pH - pPadB}
                    stroke="var(--c-ink)"
                    strokeWidth="1"
                    strokeDasharray="2 2"
                  />
                  <circle
                    cx={xForDist(dM)}
                    cy={yForLoss(lossDb)}
                    r="5"
                    fill="var(--c-beam)"
                    stroke="var(--c-panel)"
                    strokeWidth="2"
                  />

                  <text
                    x={pPadL + 8}
                    y={pH - pPadB - 8}
                    fontSize="10"
                    fontFamily="var(--f-mono)"
                    fill="var(--c-ink3)"
                  >
                    纵轴 −L (dB) · 向上为信号更强
                  </text>
                </svg>
              ) : (
                <svg
                  viewBox={`0 0 ${pW} ${pH}`}
                  style={{
                    width: '100%',
                    height: 'auto',
                    display: 'block',
                    marginTop: 10,
                    background: 'var(--c-paper)',
                    borderRadius: 6,
                    border: '1px solid var(--c-rule)',
                  }}
                  role="img"
                  aria-label="固定距离下相对自由空间增益随接收高度变化曲线"
                >
                  {[6, 0, -6, -12, -18, -24, -30].map((g) => {
                    const sy = yForRelGain(g);
                    return (
                      <g key={g}>
                        <line
                          x1={pPadL}
                          y1={sy}
                          x2={pW - pPadR}
                          y2={sy}
                          stroke={g === 0 ? 'var(--c-ink3)' : 'var(--c-rule)'}
                          strokeWidth={g === 0 ? 1.1 : 0.7}
                          strokeDasharray={g === 0 ? '5 3' : '3 3'}
                        />
                        <text
                          x={pPadL - 6}
                          y={sy + 3.5}
                          textAnchor="end"
                          fontSize="10"
                          fontFamily="var(--f-mono)"
                          fill="var(--c-ink3)"
                        >
                          {g > 0 ? `+${g}` : g} dB
                        </text>
                      </g>
                    );
                  })}

                  {[1, 2, 4, 6, 8, 10, 12].map((h) => (
                    <text
                      key={h}
                      x={xForHr(h)}
                      y={pH - 12}
                      textAnchor="middle"
                      fontSize="10"
                      fontFamily="var(--f-mono)"
                      fill="var(--c-ink3)"
                    >
                      {h} m
                    </text>
                  ))}

                  {/* First Peak & First Null Markers */}
                  {reflection &&
                    groundId === 'ideal_grazing' &&
                    heightCurve.firstMaxHrM >= 0.4 &&
                    heightCurve.firstMaxHrM <= 12 && (
                      <g>
                        <line
                          x1={xForHr(heightCurve.firstMaxHrM)}
                          y1={pPadT}
                          x2={xForHr(heightCurve.firstMaxHrM)}
                          y2={pH - pPadB}
                          stroke="var(--c-ok)"
                          strokeWidth="1.2"
                          strokeDasharray="4 3"
                        />
                        <text
                          x={xForHr(heightCurve.firstMaxHrM) + 4}
                          y={pPadT + 14}
                          fontSize="10"
                          fontFamily="var(--f-mono)"
                          fill="var(--c-ok)"
                          fontWeight="600"
                        >
                          第1峰 {heightCurve.firstMaxHrM.toFixed(2)} m（近似）
                        </text>
                      </g>
                    )}
                  {reflection &&
                    groundId === 'ideal_grazing' &&
                    heightCurve.firstNullHrM >= 0.4 &&
                    heightCurve.firstNullHrM <= 12 && (
                      <g>
                        <line
                          x1={xForHr(heightCurve.firstNullHrM)}
                          y1={pPadT}
                          x2={xForHr(heightCurve.firstNullHrM)}
                          y2={pH - pPadB}
                          stroke="var(--c-warn)"
                          strokeWidth="1.2"
                          strokeDasharray="4 3"
                        />
                        <text
                          x={xForHr(heightCurve.firstNullHrM) + 4}
                          y={pH - pPadB - 8}
                          fontSize="10"
                          fontFamily="var(--f-mono)"
                          fill="var(--c-warn)"
                          fontWeight="600"
                        >
                          谷位近似 {heightCurve.firstNullHrM.toFixed(2)} m
                        </text>
                      </g>
                    )}

                  <path d={heightGainPath} fill="none" stroke="var(--c-beam)" strokeWidth="2" />
                  {hr >= 0.4 && hr <= 12 && (
                    <circle
                      cx={xForHr(hr)}
                      cy={yForRelGain(deltaDb)}
                      r="5"
                      fill="var(--c-amp)"
                      stroke="var(--c-panel)"
                      strokeWidth="2"
                    />
                  )}

                  <text
                    x={pPadL + 8}
                    y={pPadT + 13}
                    fontSize="10.5"
                    fontFamily="var(--f-mono)"
                    fill="var(--c-ink2)"
                  >
                    高度扫描（固定 d={dM >= 1000 ? `${(dM / 1000).toFixed(2)} km` : `${dM.toFixed(2)} m`}
                    ）：相对自由空间增益 P_r / P_fs (dB)
                  </text>
                </svg>
              )}
            </div>
          )}
          {scanMode !== 'street' && (
            <div className="r9-hint">
              上图镜像为几何构造，纵向比例随距离调整。下图为有限采样，密集条纹可能漏过深谷。自由空间虚线按水平距离计算，断点和远区渐近线仅供理想掠射对照。
              {scanMode === 'height' && '高度曲线仅显示 0.4 至 12 m。'}
            </div>
          )}
          <details className="r9-meter" open={scanMode !== 'street'}>
            <summary>核对路径损耗、断点和远区近似</summary>
            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))',
                gap: 8,
                marginTop: 12,
              }}
            >
              <div className="ro">
                <div className="ro-k">理想断点 / 自由空间交点</div>
                <div className="ro-v num" style={{ color: 'var(--c-geom)' }}>
                  {active.breakpointM.toFixed(1)} m / {active.crossoverM.toFixed(0)} m
                </div>
                <div style={{ fontSize: 11, color: 'var(--c-ink3)' }}>理想掠射下的近似位置</div>
              </div>

              <div className="ro">
                <div className="ro-k">路径损耗 / 相对水平距 FSPL</div>
                <div className="ro-v num" style={{ color: -deltaDb > 3 ? 'var(--c-warn)' : 'var(--c-ok)' }}>
                  {lossDb.toFixed(2)} dB（{-deltaDb >= 0 ? '+' : ''}
                  {(-deltaDb).toFixed(2)} dB）
                </div>
                <div style={{ fontSize: 11, color: 'var(--c-ink3)' }}>
                  L_fs={active.fsplDb.toFixed(2)} dB · d⁴ 渐近={active.d4LawDb.toFixed(2)} dB
                </div>
              </div>

              <div className="ro">
                <div className="ro-k">局部斜率 / 球面发散因子</div>
                <div className="ro-v num">
                  {!reflection ? '仅直达' : slope !== null ? `${slope.toFixed(1)} dB/十倍程` : '干涉快变区'}
                </div>
                <div style={{ fontSize: 11, color: 'var(--c-ink3)' }}>
                  D = {active.divergenceFactor.toFixed(3)} · D |Γ| ={' '}
                  {reflection ? active.gammaMag.toFixed(3) : '—'}
                </div>
              </div>

              <div className="ro">
                <div className="ro-k">程差 Δ 与掠射角 ψ</div>
                <div className="ro-v num">
                  Δ = {(active.pathDiffM * 100).toFixed(2)} cm · ψ = {active.psiDeg.toFixed(2)}°
                </div>
                <div style={{ fontSize: 11, color: 'var(--c-ink3)' }}>
                  仅程差相位 {(active.phaseDiffRad / Math.PI).toFixed(2)} π
                </div>
              </div>
            </div>
          </details>
          <DesignActions route="W2" />
        </div>
      </div>
    </MathProse>
  );
}
