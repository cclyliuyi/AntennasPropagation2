import { coverageCheck } from '../../chapters/ch12/insights.ts';
import { useStreet } from '../../chapters/ch12/StreetContext.tsx';
import { useEffect, useMemo, useState } from 'react';
import { AlertTriangle, CheckCircle2, RefreshCw } from 'lucide-react';
import {
  PATHLOSS_MODEL_META,
  areaCoverageFromMargin,
  cellRadiusM,
  edgeCoverageProb,
  evaluatePathLoss,
  generateShadowScatter,
  localPathLossExponent,
  shadowAutocorr,
  shadowMarginDb,
  type PathLossModelId,
} from '../../kernel/channel/index.ts';
import { MathProse } from '../RichText.tsx';

export interface S1ExternalPreset {
  models?: PathLossModelId[];
  freqMhz?: number;
  hb?: number;
  hm?: number;
  showScatter?: boolean;
  sigmaS?: number;
  edgeTargetPct?: number;
  seed?: number;
  nonce?: number;
}

interface S1PathLossShadowProps {
  externalPreset?: S1ExternalPreset | null;
  onGateG1Pass?: () => void;
  onWriteShadowMargin?: (marginDb: number, label: string, source: string) => void;
}

const SELECTABLE_MODELS: PathLossModelId[] = [
  'fspl',
  'tworay',
  'hata_urban',
  'hata_suburban',
  'hata_open',
  'cost231_med',
  'tr38901_uma_los',
  'tr38901_uma_nlos',
  'tr38901_umi_los',
  'tr38901_umi_nlos',
  'log_distance',
];

export function S1PathLossShadow({
  externalPreset,
  onGateG1Pass,
  onWriteShadowMargin,
}: S1PathLossShadowProps) {
  const {street, update}=useStreet();
  const [freqMhz, setFreqMhz] = useState<number>(900);
  const [hbM, setHbM] = useState<number>(30);
  const [hmM, setHmM] = useState<number>(1.5);
  const [models, setModels] = useState<PathLossModelId[]>(['fspl', 'hata_urban', 'hata_suburban', 'hata_open']);
  const [customNL, setCustomNL] = useState<number>(3.5);
  const [cursorM, setCursorM] = useState<number>(1000);
  const [sigmaS, setSigmaS] = useState<number>(8);
  const [useModelSigma, setUseModelSigma] = useState<boolean>(false);
  const [manualMarginDb, setManualMarginDb] = useState<number>(0);
  const [edgeTargetPct, setEdgeTargetPct] = useState<number>(90);
  const [marginMode, setMarginMode] = useState<'manual' | 'target'>('manual');
  const [maplDb, setMaplDb] = useState<number>(140);
  const [showScatter, setShowScatter] = useState<boolean>(true);
  const [scatterCount, setScatterCount] = useState<number>(240);
  const [seed, setSeed] = useState<number>(12);
  const [wroteFlash, setWroteFlash] = useState<boolean>(false);

  useEffect(() => {
    if (!externalPreset) return;
    if (externalPreset.models) setModels(externalPreset.models);
    if (externalPreset.freqMhz !== undefined) setFreqMhz(externalPreset.freqMhz);
    if (externalPreset.hb !== undefined) setHbM(externalPreset.hb);
    if (externalPreset.hm !== undefined) setHmM(externalPreset.hm);
    if (externalPreset.showScatter !== undefined) setShowScatter(externalPreset.showScatter);
    if (externalPreset.sigmaS !== undefined) {
      setUseModelSigma(false);
      setSigmaS(externalPreset.sigmaS);
    }
    if (externalPreset.edgeTargetPct !== undefined) {
      setEdgeTargetPct(externalPreset.edgeTargetPct);
      setMarginMode('target');
    }
    if (externalPreset.seed !== undefined) setSeed(externalPreset.seed);
  }, [externalPreset]);

  const primaryModel = useMemo<PathLossModelId>(() => {
    const nonFspl = models.find((m) => m !== 'fspl' && m !== 'tworay');
    return nonFspl ?? models[0] ?? 'hata_urban';
  }, [models]);

  const freqHz = freqMhz * 1e6;
  const effectiveSigma = useModelSigma ? PATHLOSS_MODEL_META[primaryModel].defaultSigma : sigmaS;
  const activeMarginDb =
    marginMode === 'target' ? shadowMarginDb(effectiveSigma, edgeTargetPct / 100) : manualMarginDb;
  const actualEdgePct = edgeCoverageProb(effectiveSigma, activeMarginDb) * 100;

  const [sawOutside, setSawOutside]=useState(false);
  function resetLocal() {
    setFreqMhz(900);
    setHbM(30);
    setHmM(1.5);
    setModels(['fspl', 'hata_urban', 'hata_suburban', 'hata_open']);
    setCustomNL(3.5);
    setCursorM(1000);
    setSigmaS(8);
    setUseModelSigma(false);
    setManualMarginDb(0);
    setEdgeTargetPct(90);
    setMarginMode('manual');
    setMaplDb(140);
    setShowScatter(true);
    setScatterCount(240);
    setSeed(12);
    setWroteFlash(false);
    setSawOutside(false);
  }
  useEffect(()=>{
    if (models.includes('hata_urban') && freqMhz === 3500) setSawOutside(true);
  },[freqMhz,models]);

  const dMin = 20;
  const dMax = 10000;
  const logMin = Math.log10(dMin);
  const logMax = Math.log10(dMax);

  const W = 680;
  const H = 330;
  const padL = 52;
  const padR = 18;
  const padT = 18;
  const padB = 34;
  const plotW = W - padL - padR;
  const plotH = H - padT - padB;
  const yMin = 50;
  const yMax = 185;

  const mapX = (d: number) => padL + ((Math.log10(Math.max(dMin, Math.min(dMax, d))) - logMin) / (logMax - logMin)) * plotW;
  const mapY = (lDb: number) => padT + ((yMax - Math.max(yMin, Math.min(yMax, lDb))) / (yMax - yMin)) * plotH;

  // Evaluate curve segments (solid inside valid range, dashed --c-approx outside! Iron Rule #3)
  const curves = useMemo(() => {
    const nPts = 160;
    const customLog = { L0Db: evaluatePathLoss({ model: 'fspl', freqHz, distM: 1 }).lossDb, d0M: 1, nL: customNL };
    return models.map((modelId) => {
      const validRuns: string[] = [];
      const invalidRuns: string[] = [];
      let curValid = '';
      let curInvalid = '';
      let anyInvalid = false;

      for (let i = 0; i < nPts; i++) {
        const d = Math.pow(10, logMin + ((logMax - logMin) * i) / (nPts - 1));
        const res = evaluatePathLoss({ model: modelId, freqHz, distM: d, hbM, hmM, customLog });
        const pt = `${mapX(d).toFixed(1)},${mapY(res.lossDb).toFixed(1)}`;
        if (res.inRange) {
          if (curInvalid) {
            invalidRuns.push(curInvalid);
            curInvalid = '';
          }
          curValid += (curValid ? ' L' : 'M') + pt;
        } else {
          anyInvalid = true;
          if (curValid) {
            validRuns.push(curValid);
            curValid = '';
          }
          curInvalid += (curInvalid ? ' L' : 'M') + pt;
        }
      }
      if (curValid) validRuns.push(curValid);
      if (curInvalid) invalidRuns.push(curInvalid);

      const atCursor = evaluatePathLoss({ model: modelId, freqHz, distM: cursorM, hbM, hmM, customLog });
      const nL = localPathLossExponent({ model: modelId, freqHz, distM: cursorM, hbM, hmM, customLog });
      return {
        modelId,
        meta: PATHLOSS_MODEL_META[modelId],
        validRuns,
        invalidRuns,
        anyInvalid,
        atCursor,
        nL,
      };
    });
  }, [models, freqHz, hbM, hmM, customNL, cursorM]);

  // Seeded scatter cloud around primary model + ±sigma_s band
  const scatterData = useMemo(() => {
    const customLog = { L0Db: evaluatePathLoss({ model: 'fspl', freqHz, distM: 1 }).lossDb, d0M: 1, nL: customNL };
    const { residualsDb, sampleMeanDb, sampleStdDb } = generateShadowScatter(seed, scatterCount, effectiveSigma);
    const pts = residualsDb.map((res, i) => {
      const frac = (i + 0.5) / scatterCount;
      const d = Math.pow(10, logMin + (logMax - logMin) * frac);
      const med = evaluatePathLoss({ model: primaryModel, freqHz, distM: d, hbM, hmM, customLog }).lossDb;
      return { x: mapX(d), y: mapY(med + res), res };
    });

    // ±sigma band polygon along primary model
    const bandTop: string[] = [];
    const bandBot: string[] = [];
    for (let i = 0; i <= 60; i++) {
      const d = Math.pow(10, logMin + ((logMax - logMin) * i) / 60);
      const med = evaluatePathLoss({ model: primaryModel, freqHz, distM: d, hbM, hmM, customLog }).lossDb;
      const x = mapX(d).toFixed(1);
      bandTop.push(`${i === 0 ? 'M' : 'L'}${x},${mapY(med + effectiveSigma).toFixed(1)}`);
      bandBot.unshift(`L${x},${mapY(med - effectiveSigma).toFixed(1)}`);
    }

    // Residual histogram (15 bins from -3σ to +3σ)
    const nBins = 15;
    const binRange = Math.max(12, effectiveSigma * 3.2);
    const counts = new Array<number>(nBins).fill(0);
    for (const r of residualsDb) {
      const idx = Math.floor(((r + binRange) / (2 * binRange)) * nBins);
      if (idx >= 0 && idx < nBins) counts[idx]++;
    }
    const maxCount = Math.max(1, ...counts);

    return { pts, bandPath: `${bandTop.join(' ')} ${bandBot.join(' ')} Z`, sampleMeanDb, sampleStdDb, counts, maxCount, binRange };
  }, [seed, scatterCount, effectiveSigma, primaryModel, freqHz, hbM, hmM, customNL]);

  const los = curves.find(c => c.modelId === 'tr38901_uma_los')?.atCursor;
  const nlos = curves.find(c => c.modelId === 'tr38901_uma_nlos')?.atCursor;
  const primaryEval = curves.find((c) => c.modelId === primaryModel) ?? curves[0];
  const areaCovPct = areaCoverageFromMargin(effectiveSigma, Math.max(1.5, primaryEval?.nL ?? 3.5), activeMarginDb) * 100;
  const radiusInput = {
    model: primaryModel, freqHz, hbM, hmM,
    customLog: { L0Db: evaluatePathLoss({ model: 'fspl', freqHz, distM: 1 }).lossDb, d0M: 1, nL: customNL },
  };
  const radiusNoMargin = cellRadiusM(radiusInput, maplDb, 0);
  const radiusWithMargin = cellRadiusM(radiusInput, maplDb, activeMarginDb);
  const extrapolated = [radiusNoMargin, radiusWithMargin].some(
    (distM) => !evaluatePathLoss({ ...radiusInput, distM }).inRange,
  );

  const toggleModel = (id: PathLossModelId) => {
    setModels((prev) => {
      if (prev.includes(id)) {
        return prev.length > 1 ? prev.filter((m) => m !== id) : prev;
      }
      return [...prev, id];
    });
  };

  const outOfRangeModels = curves.filter((c) => !c.atCursor.inRange);
  const g1Hint = coverageCheck(street, {
    sawOutside, models, freqMhz, distanceM: cursorM, showScatter,
    inRange: outOfRangeModels.length === 0,
    sigmaDb: effectiveSigma,
    targetPct: marginMode === 'target' ? edgeTargetPct : null,
  });

  useEffect(() => {
    setWroteFlash(false);
  }, [models, freqMhz, cursorM, showScatter, effectiveSigma, marginMode, edgeTargetPct, activeMarginDb, g1Hint]);

  return (
    <MathProse>
    <div id="sandbox-S1" className="sbx">
      <div className="sbx-head">
        <div>
          <div className="sbx-kicker">S1 · 路径损耗模型对比台与对数正态阴影</div>
          <div className="sbx-title">要让更多边缘地点收到信号，小区半径得缩短多少？</div>
        </div>
        <div style={{ display: 'flex', gap: 6, alignItems: 'center', flexWrap: 'wrap' }}>
          <span className="sbx-badge">散点 {scatterCount} 点 · 种子 #{seed}</span>
          <button type="button" className="btn btn-sm" onClick={() => setSeed((s) => s + 1)}>
            <RefreshCw size={13} /> 换一组
          </button>
          <button
            type="button"
            className="btn btn-sm btn-primary"
            onClick={() => {
              if (!g1Hint) onGateG1Pass?.();
              update({shadowDb:activeMarginDb,edgeCoveragePct:marginMode==='target'?edgeTargetPct:undefined});
              onWriteShadowMargin?.(
                activeMarginDb,
                `阴影余量（边缘覆盖 ${actualEdgePct.toFixed(1)}%, σ_s=${effectiveSigma} dB）`,
                'ch12.S1 (channel/shadow)',
              );
              setWroteFlash(true);
              setTimeout(() => setWroteFlash(false), 1800);
            }}
          >
            {wroteFlash ? <><CheckCircle2 size={13} /> 已写入瀑布图</> : '阴影余量写入瀑布图'}
          </button>
        </div>
      </div>

      <div className="st12-row st12-apply">
        <button type="button" onClick={()=>{setFreqMhz(street.freqGhz*1000);setCursorM(street.distanceM);setModels(['fspl','tr38901_uma_los','tr38901_uma_nlos']);setSeed(street.seed)}}>读取街道距离与载频</button>
        <button type="button" onClick={() => {
          setModels(['fspl', 'hata_urban']);
          setHbM(30);
          setHmM(1.5);
          setFreqMhz(3500);
          setCursorM(1000);
        }}>Hata 城区 · 3.5 GHz</button>
        {[90, 99].map((pct) => (
          <button type="button" key={pct}
            aria-pressed={!useModelSigma && sigmaS === 8 && marginMode === 'target' && edgeTargetPct === pct}
            onClick={() => {
              setUseModelSigma(false);
              setSigmaS(8);
              setMarginMode('target');
              setEdgeTargetPct(pct);
            }}>σ = 8 dB · 边缘 {pct}%</button>
        ))}
        <button type="button" onClick={resetLocal}>复位本台</button>
        <button type="button" onClick={()=>update({freqGhz:freqMhz/1000,distanceM:cursorM})}>把距离和载频用于街道</button>
        <small>街道 {street.distanceM} m · {street.freqGhz} GHz。复位只改本台。写入瀑布图时，街道同步采用当前阴影余量和边缘目标。</small>
        {los?.inRange && nlos?.inRange && <small>
          游标 {cursorM} m · {freqMhz / 1000} GHz。城市宏小区中值损耗，视距 {los.lossDb.toFixed(2)} dB，
          非视距 {nlos.lossDb.toFixed(2)} dB，相差 <b>{Math.abs(nlos.lossDb - los.lossDb).toFixed(2)} dB</b>。
          当前另留阴影余量 {activeMarginDb.toFixed(2)} dB。
        </small>}
        <small role="status">
          G1　{outOfRangeModels.length > 0 && '模型越界，写入的只是统计余量，不能据此确定站距。'}
          {g1Hint ?? (wroteFlash ? '已在适用范围内核对并写入余量。' : '测点与余量符合题设，点“阴影余量写入瀑布图”。')}
        </small>
      </div>
      {/* Model toggle strip */}
      <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', padding: '10px 14px', borderBottom: '1px solid var(--c-line)', background: 'var(--c-surface-2)' }}>
        {SELECTABLE_MODELS.map((id) => {
          const active = models.includes(id);
          return (
            <button
              key={id}
              type="button"
              onClick={() => toggleModel(id)}
              aria-pressed={active}
              className={`btn btn-sm ${active ? 'btn-primary' : ''}`}
              style={{ fontSize: '0.75rem' }}
            >
              {PATHLOSS_MODEL_META[id].shortLabel}
            </button>
          );
        })}
      </div>

      <div className="ch12-s1-grid" style={{ padding: 14 }}>
        {/* Left: Log-Log Path Loss Plot + Residual Histogram */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          {outOfRangeModels.length > 0 && (
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: 8,
                padding: '7px 10px',
                borderRadius: 6,
                border: '1px dashed var(--c-approx)',
                background: 'var(--c-surface-2)',
                fontSize: '0.78rem',
                color: 'var(--c-ink)',
              }}
            >
              <AlertTriangle size={15} style={{ color: 'var(--c-approx)', flexShrink: 0 }} />
              <span>
                <strong>超出模型适用范围（虚线外推）：</strong>
                {outOfRangeModels.map((c) => `${c.meta.shortLabel}（${c.atCursor.validReasons[0] ?? c.atCursor.validSummary}）`).join('；')}
              </span>
            </div>
          )}

          <svg viewBox={`0 0 ${W} ${H}`} style={{ width: '100%', height: 'auto', display: 'block', background: 'var(--c-surface)', border: '1px solid var(--c-line)', borderRadius: 8 }} role="img" aria-label="双对数路径损耗曲线与阴影散点">
            {/* Horizontal grid */}
            {[60, 80, 100, 120, 140, 160, 180].map((l) => {
              const y = mapY(l);
              return (
                <g key={l}>
                  <line x1={padL} y1={y} x2={W - padR} y2={y} stroke="var(--c-line)" strokeDasharray="3 4" />
                  <text x={padL - 7} y={y + 3.5} textAnchor="end" fontSize="10" fontFamily="var(--font-mono)" fill="var(--c-ink-3)">{l}</text>
                </g>
              );
            })}

            {/* Log distance ticks */}
            {[20, 50, 100, 200, 500, 1000, 2000, 5000, 10000].map((d) => {
              const x = mapX(d);
              return (
                <g key={d}>
                  <line x1={x} y1={padT} x2={x} y2={H - padB} stroke="var(--c-line)" strokeOpacity="0.6" />
                  <text x={x} y={H - 12} textAnchor="middle" fontSize="9.5" fontFamily="var(--font-mono)" fill="var(--c-ink-3)">
                    {d >= 1000 ? `${d / 1000}k` : d}
                  </text>
                </g>
              );
            })}

            {/* MAPL horizontal line */}
            <line x1={padL} y1={mapY(maplDb)} x2={W - padR} y2={mapY(maplDb)} stroke="var(--c-warn)" strokeDasharray="5 4" strokeWidth="1.2" />
            <text x={padL + 6} y={mapY(maplDb) - 4} fontSize="9.5" fontFamily="var(--font-mono)" fill="var(--c-warn)">
              MAPL = {maplDb} dB（扣阴影余量后限值 {(maplDb - activeMarginDb).toFixed(1)} dB）
            </text>

            {/* ±sigma_s band around primary model */}
            {effectiveSigma > 0 && <path d={scatterData.bandPath} fill="var(--c-amp)" fillOpacity="0.14" />}

            {/* Seeded scatter cloud */}
            {showScatter &&
              effectiveSigma > 0 &&
              scatterData.pts.map((pt, i) => (
                <circle key={i} cx={pt.x} cy={pt.y} r="2.1" fill="var(--c-amp)" fillOpacity="0.48" />
              ))}

            {/* Model curves: solid inside valid range, --c-approx dashed outside */}
            {curves.map((c) => (
              <g key={c.modelId}>
                {c.validRuns.map((dStr, idx) => (
                  <path
                    key={`v-${idx}`}
                    d={dStr}
                    fill="none"
                    stroke={c.meta.color}
                    strokeWidth={c.modelId === primaryModel ? 2.6 : 1.7}
                  />
                ))}
                {c.invalidRuns.map((dStr, idx) => (
                  <path
                    key={`inv-${idx}`}
                    d={dStr}
                    fill="none"
                    stroke="var(--c-approx)"
                    strokeWidth="1.6"
                    strokeDasharray="6 4"
                  />
                ))}
              </g>
            ))}

            {/* Cursor vertical line */}
            <line x1={mapX(cursorM)} y1={padT} x2={mapX(cursorM)} y2={H - padB} stroke="var(--c-ink)" strokeWidth="1.3" strokeDasharray="3 3" />
            {curves.map((c) => (
              <circle
                key={`dot-${c.modelId}`}
                cx={mapX(cursorM)}
                cy={mapY(c.atCursor.lossDb)}
                r="4"
                fill={c.atCursor.inRange ? c.meta.color : 'var(--c-approx)'}
                stroke="var(--c-surface)"
                strokeWidth="1.5"
              />
            ))}

            {/* Fixed top-right legend */}
            <g transform={`translate(${W - 210}, ${padT + 4})`}>
              <rect width="188" height="54" rx="6" fill="var(--c-surface)" fillOpacity="0.93" stroke="var(--c-line)" />
              <line x1="8" y1="14" x2="28" y2="14" stroke="var(--c-geom)" strokeWidth="2.6" />
              <text x="34" y="17.5" fontSize="9.5" fill="var(--c-ink)">路径损耗中值（适用内）</text>
              <line x1="8" y1="29" x2="28" y2="29" stroke="var(--c-approx)" strokeWidth="1.8" strokeDasharray="5 3" />
              <text x="34" y="32.5" fontSize="9.5" fill="var(--c-ink)">超出模型适用范围</text>
              <circle cx="18" cy="44" r="3" fill="var(--c-amp)" fillOpacity="0.65" />
              <text x="34" y="47.5" fontSize="9.5" fill="var(--c-ink)">对数正态阴影散点 ±σ_s</text>
            </g>

            <text x="14" y={H / 2} transform={`rotate(-90 14 ${H / 2})`} textAnchor="middle" fontSize="10.5" fill="var(--c-ink-2)">
              路径损耗 L(d) (dB)
            </text>
            <text x={padL + plotW / 2} y={H - 2} textAnchor="middle" fontSize="10" fill="var(--c-ink-3)">
              距离 d (m，对数刻度) · 当前游标 {cursorM >= 1000 ? `${(cursorM / 1000).toFixed(2)} km` : `${cursorM} m`}
            </text>
          </svg>

          {/* Residual histogram (Sample vs Gaussian Theory) */}
          {showScatter && effectiveSigma > 0 && (
            <div className="card" style={{ padding: '10px 12px' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6, flexWrap: 'wrap', gap: 6 }}>
                <span style={{ fontSize: '0.78rem', fontWeight: 700 }}>
                  阴影残差 X_σ 直方图（样本 {scatterCount} 点 vs 理论高斯 N(0, {effectiveSigma.toFixed(1)}²)）
                </span>
                <span style={{ fontSize: '0.74rem', fontFamily: 'var(--font-mono)', color: 'var(--c-ink-2)' }}>
                  样本均值 {scatterData.sampleMeanDb.toFixed(2)} dB · 样本标准差 {scatterData.sampleStdDb.toFixed(2)} dB · 种子 #{seed}
                </span>
              </div>
              <svg viewBox="0 0 440 86" style={{ width: '100%', height: 78, display: 'block' }}>
                {scatterData.counts.map((cnt, i) => {
                  const bw = 400 / scatterData.counts.length;
                  const h = (cnt / scatterData.maxCount) * 56;
                  return (
                    <rect
                      key={i}
                      x={20 + i * bw + 1}
                      y={66 - h}
                      width={bw - 2}
                      height={h}
                      fill="var(--c-beam)"
                      fillOpacity="0.32"
                      stroke="var(--c-beam)"
                      strokeWidth="0.6"
                    />
                  );
                })}
                {/* Theoretical Gaussian overlay */}
                {(() => {
                  const pts: string[] = [];
                  const peakGauss = 1 / (effectiveSigma * Math.sqrt(2 * Math.PI));
                  const binW = (2 * scatterData.binRange) / scatterData.counts.length;
                  const expectedPeakCount = scatterCount * binW * peakGauss;
                  const scaleH = 56 / Math.max(scatterData.maxCount, expectedPeakCount);
                  for (let i = 0; i <= 60; i++) {
                    const xVal = -scatterData.binRange + (2 * scatterData.binRange * i) / 60;
                    const pdf = (1 / (effectiveSigma * Math.sqrt(2 * Math.PI))) * Math.exp(-0.5 * (xVal / effectiveSigma) ** 2);
                    const px = 20 + (i / 60) * 400;
                    const py = 66 - Math.min(60, scatterCount * binW * pdf * scaleH);
                    pts.push(`${i === 0 ? 'M' : 'L'}${px.toFixed(1)},${py.toFixed(1)}`);
                  }
                  return <path d={pts.join(' ')} fill="none" stroke="var(--c-ink)" strokeWidth="1.6" />;
                })()}
                <text x="20" y="80" fontSize="9" fontFamily="var(--font-mono)" fill="var(--c-ink-3)">−{scatterData.binRange.toFixed(0)} dB</text>
                <text x="220" y="80" textAnchor="middle" fontSize="9" fontFamily="var(--font-mono)" fill="var(--c-ink-3)">0 dB</text>
                <text x="420" y="80" textAnchor="end" fontSize="9" fontFamily="var(--font-mono)" fill="var(--c-ink-3)">+{scatterData.binRange.toFixed(0)} dB</text>
              </svg>
            </div>
          )}
        </div>

        {/* Right: Parameters & Readouts */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          <div className="card" style={{ padding: '10px 12px', display: 'flex', flexDirection: 'column', gap: 9 }}>
            <div style={{ fontSize: '0.78rem', fontWeight: 700, color: 'var(--c-ink-2)' }}>链路与环境参数</div>

            <label style={{ fontSize: '0.77rem' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                <span>载频 f</span>
                <strong style={{ fontFamily: 'var(--font-mono)' }}>
                  {freqMhz >= 1000 ? `${(freqMhz / 1000).toFixed(2)} GHz` : `${freqMhz.toFixed(0)} MHz`}
                </strong>
              </div>
              <input
                type="range"
                min={Math.log10(150)}
                max={Math.log10(100000)}
                step={0.01}
                value={Math.log10(freqMhz)}
                onChange={(e) => setFreqMhz(Math.round(Math.pow(10, Number(e.target.value))))}
                style={{ width: '100%' }}
              />
              <div style={{ display: 'flex', gap: 4, marginTop: 4, flexWrap: 'wrap' }}>
                {[900, 1800, 3500, 28000].map((f) => (
                  <button key={f} type="button" className="btn btn-sm" onClick={() => setFreqMhz(f)}>
                    {f >= 1000 ? `${f / 1000} GHz` : `${f} M`}
                  </button>
                ))}
              </div>
            </label>

            <label style={{ fontSize: '0.77rem' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                <span>游标距离 d</span>
                <strong style={{ fontFamily: 'var(--font-mono)' }}>{cursorM >= 1000 ? `${(cursorM / 1000).toFixed(2)} km` : `${cursorM} m`}</strong>
              </div>
              <input
                type="range"
                min={Math.log10(20)}
                max={Math.log10(10000)}
                step={0.01}
                value={Math.log10(cursorM)}
                onChange={(e) => setCursorM(Math.round(Math.pow(10, Number(e.target.value))))}
                style={{ width: '100%' }}
              />
            </label>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
              <label style={{ fontSize: '0.76rem' }}>
                <div>基站 h_b = <strong>{hbM} m</strong></div>
                <input type="range" min={5} max={200} step={1} value={hbM} onChange={(e) => setHbM(Number(e.target.value))} style={{ width: '100%' }} />
              </label>
              <label style={{ fontSize: '0.76rem' }}>
                <div>终端 h_m = <strong>{hmM} m</strong></div>
                <input type="range" min={1} max={10} step={0.5} value={hmM} onChange={(e) => setHmM(Number(e.target.value))} style={{ width: '100%' }} />
              </label>
            </div>

            {models.includes('log_distance') && (
              <label style={{ fontSize: '0.76rem' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                  <span>自定义路径损耗指数 n_L</span>
                  <strong style={{ fontFamily: 'var(--font-mono)' }}>{customNL.toFixed(2)}</strong>
                </div>
                <input type="range" min={1.6} max={6.0} step={0.1} value={customNL} onChange={(e) => setCustomNL(Number(e.target.value))} style={{ width: '100%' }} />
              </label>
            )}
          </div>

          {/* Shadow Margin & Coverage Card (Gate G1 interactive) */}
          <div className="card" style={{ padding: '10px 12px', display: 'flex', flexDirection: 'column', gap: 8, borderLeft: '3px solid var(--c-amp)' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <span style={{ fontSize: '0.78rem', fontWeight: 700 }}>对数正态阴影与覆盖率核算</span>
              <label style={{ fontSize: '0.72rem', display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                <input type="checkbox" checked={useModelSigma} onChange={(e) => setUseModelSigma(e.target.checked)} />
                按模型取 σ_s
              </label>
            </div>

            <label style={{ fontSize: '0.76rem' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                <span>阴影标准差 σ_s</span>
                <strong style={{ fontFamily: 'var(--font-mono)' }}>{effectiveSigma.toFixed(2)} dB</strong>
              </div>
              <input
                type="range"
                min={0}
                max={12}
                step={0.5}
                disabled={useModelSigma}
                value={effectiveSigma}
                onChange={(e) => setSigmaS(Number(e.target.value))}
                style={{ width: '100%' }}
              />
            </label>

            <div style={{ display: 'flex', gap: 6 }}>
              <button
                type="button"
                className={`btn btn-sm ${marginMode === 'manual' ? 'btn-primary' : ''}`}
                onClick={() => setMarginMode('manual')}
              >
                手动调节阴影余量
              </button>
              <button
                type="button"
                className={`btn btn-sm ${marginMode === 'target' ? 'btn-primary' : ''}`}
                onClick={() => setMarginMode('target')}
              >
                按边缘目标反算（G1）
              </button>
            </div>

            {marginMode === 'manual' ? (
              <label style={{ fontSize: '0.76rem' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                  <span>阴影余量 M_阴</span>
                  <strong style={{ fontFamily: 'var(--font-mono)', color: 'var(--c-amp)' }}>{manualMarginDb.toFixed(2)} dB</strong>
                </div>
                <input
                  type="range"
                  min={0}
                  max={22}
                  step={0.1}
                  value={manualMarginDb}
                  onChange={(e) => setManualMarginDb(Number(e.target.value))}
                  style={{ width: '100%' }}
                />
              </label>
            ) : (
              <label style={{ fontSize: '0.76rem' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                  <span>边缘覆盖概率目标</span>
                  <strong style={{ fontFamily: 'var(--font-mono)' }}>{edgeTargetPct.toFixed(1)}%</strong>
                </div>
                <input
                  type="range"
                  min={50}
                  max={99.5}
                  step={0.5}
                  value={edgeTargetPct}
                  onChange={(e) => setEdgeTargetPct(Number(e.target.value))}
                  style={{ width: '100%' }}
                />
              </label>
            )}

            <label style={{ fontSize: '0.76rem' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                <span>最大允许路径损耗 MAPL</span>
                <strong style={{ fontFamily: 'var(--font-mono)' }}>{maplDb} dB</strong>
              </div>
              <input type="range" min={90} max={170} step={1} value={maplDb} onChange={(e) => setMaplDb(Number(e.target.value))} style={{ width: '100%' }} />
            </label>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 6, marginTop: 2 }}>
              <div style={{ padding: '6px 8px', background: 'var(--c-surface-2)', borderRadius: 6 }}>
                <div style={{ fontSize: '0.68rem', color: 'var(--c-ink-3)' }}>阴影余量（边缘 {actualEdgePct.toFixed(1)}%）</div>
                <div style={{ fontFamily: 'var(--font-mono)', fontWeight: 700, fontSize: '0.9rem', color: 'var(--c-amp)' }}>
                  {activeMarginDb.toFixed(2)} dB
                </div>
              </div>
              <div style={{ padding: '6px 8px', background: 'var(--c-surface-2)', borderRadius: 6 }}>
                <div style={{ fontSize: '0.68rem', color: 'var(--c-ink-3)' }}>圆形小区面积覆盖率</div>
                <div style={{ fontFamily: 'var(--font-mono)', fontWeight: 700, fontSize: '0.9rem', color: 'var(--c-ok)' }}>
                  {areaCovPct.toFixed(2)}%
                </div>
              </div>
              <div style={{ padding: '6px 8px', background: 'var(--c-surface-2)', borderRadius: 6 }}>
                <div style={{ fontSize: '0.68rem', color: 'var(--c-ink-3)' }}>小区半径（无阴影余量）</div>
                <div style={{ fontFamily: 'var(--font-mono)', fontWeight: 700, fontSize: '0.88rem' }}>
                  {radiusNoMargin >= 1000 ? `${(radiusNoMargin / 1000).toFixed(2)} km` : `${radiusNoMargin.toFixed(0)} m`}
                </div>
              </div>
              <div style={{ padding: '6px 8px', background: 'var(--c-surface-2)', borderRadius: 6 }}>
                <div style={{ fontSize: '0.68rem', color: 'var(--c-ink-3)' }}>小区半径（留阴影余量）</div>
                <div style={{ fontFamily: 'var(--font-mono)', fontWeight: 700, fontSize: '0.88rem', color: 'var(--c-geom)' }}>
                  {radiusWithMargin >= 1000 ? `${(radiusWithMargin / 1000).toFixed(2)} km` : `${radiusWithMargin.toFixed(0)} m`}
                </div>
              </div>
            </div>

            <div style={{ fontSize: '0.72rem', color: 'var(--c-ink-3)', lineHeight: 1.45 }}>
              以 {PATHLOSS_MODEL_META[primaryModel].label} 计算半径，面积覆盖率按游标处的损耗指数近似。
              {extrapolated && <strong style={{ color: 'var(--c-warn)' }}> 至少一个半径已超出模型适用范围，不能据此定站距。</strong>}
              <br />
              若阴影相关距离为 50 m，相距 10 m 的两点相关系数为 <strong>{shadowAutocorr(10, 50).toFixed(3)}</strong>，
              相距 50 m 才降到 {shadowAutocorr(50, 50).toFixed(3)}。走几步往往绕不开阴影。
            </div>
          </div>

          {/* Cursor Readout Table */}
          <div className="card" style={{ padding: '8px 10px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 4 }}>
              <span style={{ fontSize: '0.75rem', fontWeight: 700 }}>游标处各模型中值读数</span>
              <label style={{ fontSize: '0.72rem', display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                <input type="checkbox" checked={showScatter} onChange={(e) => setShowScatter(e.target.checked)} />
                显示散点
              </label>
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
              {curves.map((c) => (
                <div key={c.modelId} style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.75rem', alignItems: 'center' }}>
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                    <span style={{ width: 8, height: 8, borderRadius: 2, background: c.atCursor.inRange ? c.meta.color : 'var(--c-approx)', display: 'inline-block' }} />
                    {c.meta.shortLabel}
                    {!c.atCursor.inRange && <span style={{ fontSize: '0.67rem', color: 'var(--c-approx)' }}>[越界]</span>}
                  </span>
                  <span style={{ fontFamily: 'var(--font-mono)' }}>
                    <strong>{c.atCursor.lossDb.toFixed(2)} dB</strong>
                    <span style={{ color: 'var(--c-ink-3)', marginLeft: 6 }}>n_L={c.nL.toFixed(2)}</span>
                  </span>
                </div>
              ))}
            </div>
            {showScatter && (
              <div style={{ display: 'flex', gap: 6, alignItems: 'center', marginTop: 6, fontSize: '0.72rem' }}>
                <span>散点数：</span>
                {[100, 240, 600].map((n) => (
                  <button key={n} type="button" className={`btn btn-sm ${scatterCount === n ? 'btn-primary' : ''}`} onClick={() => setScatterCount(n)}>
                    {n}
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
      </MathProse>
  );
}
