import { useEffect, useMemo, useState } from 'react';
import { Layers, Sparkles } from 'lucide-react';
import {
  minEqualTowerHeightM,
  type DiffractionModelId,
  type TerrainControlPoint,
  type TerrainPresetId,
} from '../../kernel/propGround/profile.ts';
import { DesignActions, useRouteDesign } from '../../chapters/ch09/SharedDesign.tsx';
import { defaults, profileOf, ridgeTrial } from '../../chapters/ch09/design.ts';
import { TerrainProfile } from './TerrainProfile.tsx';
import type { GroundBudgetSlot } from './LinkBudgetWaterfall.tsx';
import { MathProse } from '../RichText.tsx';
import { HardwareSpecimenStrip } from '../HardwareSpecimenStrip.tsx';
import { SANDBOX_HARDWARE } from '../../data/hardwareRealismCatalog.ts';

export interface S3ExternalPreset {
  preset?: TerrainPresetId;
  freqGhz?: number;
  dKm?: number;
  h1?: number;
  h2?: number;
  ke?: number;
  criterionFrac?: number;
  diffractionModel?: DiffractionModelId;
  nonce?: number;
  customPts?: TerrainControlPoint[];
}

interface S3FresnelProfileProps {
  externalPreset?: S3ExternalPreset | null;
  onWriteBudget: (slot: GroundBudgetSlot) => void;
  onGateG2?: (checks: boolean[]) => void;
}

const TERRAIN_OPTIONS: Array<{ id: TerrainPresetId; label: string }> = [
  { id: 'hill_mid_20m', label: '中点 20 m 山包（贯穿链路）' },
  { id: 'flat', label: '平地' },
  { id: 'ridge_12km_35m', label: '12 km 处 35 m 山脊' },
  { id: 'double_ridge', label: '双山脊' },
  { id: 'city_skyline', label: '城市屋顶群' },
  { id: 'custom', label: '自定义地形' },
];

export function S3FresnelProfile({
  externalPreset,
  onWriteBudget,
  onGateG2,
}: S3FresnelProfileProps) {
  const {draft,patch,replace} = useRouteDesign('W1');
  const {preset,freqGhz,dKm,h1,h2,ke,criterionFrac,diffractionModel,customPts} = draft;
  const [link,setLockEqual] = useState(h1===h2);
  const lockEqual = link && h1===h2;
  const [showHigherZones, setShowHigherZones] = useState<boolean>(false);
  const [showExactEllipsoid, setShowExactEllipsoid] = useState<boolean>(false);
  const [justWritten, setJustWritten] = useState(false);

  // Sync external preset (from D2, What-If #2, or Waterfall back-jump)
  useEffect(() => {
    if (!externalPreset) return;
    const {nonce, ...changes} = externalPreset;
    patch(Object.fromEntries(Object.entries(changes).filter(([,v])=>v!==undefined)));
    if (typeof changes.h1==='number' && typeof changes.h2==='number') setLockEqual(changes.h1===changes.h2);
  }, [externalPreset,patch]);

  const evalData = useMemo(()=>profileOf(draft, showExactEllipsoid),[draft,showExactEllipsoid]);
  const minReqH = useMemo(
    () =>
      minEqualTowerHeightM({
        preset,
        dKm,
        freqHz: freqGhz * 1e9,
        ke,
        frac: criterionFrac,
        customPoints: customPts,
      }),
    [preset, dKm, freqGhz, ke, criterionFrac, customPts],
  );

  const target = Math.ceil(minReqH*2)/2;

  // G2 accepts the lowest half-metre setting, or a finer passing setting.
  useEffect(() => {
    if (!onGateG2) return;
    const isSpine =
      preset === 'hill_mid_20m' &&
      Math.abs(freqGhz - 6) < .001 &&
      Math.abs(dKm - 40) < .001 &&
      Number.isFinite(ke) &&
      Math.abs(ke - 4 / 3) < .005;
    const clearance = isSpine && Math.abs(criterionFrac-.6)<.001 && evalData.passCriterion;
    onGateG2([isSpine, clearance, clearance && Math.abs(h1-h2)<.01 && h1 <= target + .001]);
  }, [preset, freqGhz, dKm, ke, h1, h2, criterionFrac, target, evalData.passCriterion, onGateG2]);

  const updateH1 = (next: number) => {
    patch(lockEqual?{h1:next,h2:next}:{h1:next});
  };
  const updateH2 = (next: number) => {
    patch(lockEqual?{h1:next,h2:next}:{h2:next});
  };

  // Build Clearance Ratio Strip SVG (x vs h_c(x)/r_1(x))
  const stripW = 960;
  const stripH = 116;
  const sPadL = 54;
  const sPadR = 54;
  const sPadT = 26;
  const sPadB = 20;
  const sPlotW = stripW - sPadL - sPadR;
  const sPlotH = stripH - sPadT - sPadB;
  const rMin = -1.2;
  const rMax = 2.0;

  const stripPath = useMemo(() => {
    const step = Math.max(1, Math.floor(evalData.samples / 220));
    const pts: string[] = [];
    for (let i = 10; i < evalData.samples - 10; i += step) {
      const x = sPadL + (evalData.xKm[i] / dKm) * sPlotW;
      const clamped = Math.max(rMin, Math.min(rMax, evalData.ratio[i]));
      const y = sPadT + sPlotH * (1 - (clamped - rMin) / (rMax - rMin));
      pts.push(`${pts.length === 0 ? 'M' : 'L'}${x.toFixed(1)},${y.toFixed(1)}`);
    }
    return pts.join(' ');
  }, [evalData, dKm, sPlotW, sPlotH]);

  const yForRatio = (r: number) => sPadT + sPlotH * (1 - (r - rMin) / (rMax - rMin));

  const handleWriteBudget = () => {
    const deltaDb = -evalData.diffLossDb; // negative = attenuation
    const presetLabel = TERRAIN_OPTIONS.find((t) => t.id === preset)?.label ?? preset;
    onWriteBudget({
      deltaDb,
      label: evalData.passCriterion ? '菲涅耳净空达标' : '地形遮挡绕射损耗',
      modelName:
        diffractionModel === 'single'
          ? '单刃形绕射'
          : diffractionModel === 'bullington'
            ? 'Bullington 等效单刃'
            : 'Deygout 多刃形',
      sourceSandbox: 'S3',
      sourceAnchor: '#ch09-s3',
      snapshotSummary: `${freqGhz.toFixed(1)} GHz · ${dKm} km · h=${h1.toFixed(1)}/${h2.toFixed(1)} m · k_e=${Number.isFinite(ke) ? ke.toFixed(2) : '∞'}（最差 ${evalData.worst.ratio.toFixed(2)} r₁）`,
      snapshotParams: {
        preset,
        freqGhz,
        dKm,
        h1,
        h2,
        ke,
        criterionFrac,
        diffractionModel,
        customPts,
      },
      fsplDb: evalData.fsplDb,
      linkTitle: `${presetLabel} · ${freqGhz.toFixed(1)} GHz · ${dKm} km`,
    });
    setJustWritten(true);
    setTimeout(() => setJustWritten(false), 1800);
  };

  return (
    <MathProse>
    <div className="sb wide" id="ch09-s3">
      <div className="sb-h">
        <div className="sb-h-l">
          <span className="sb-tag">S3 · 旗舰实验</span>
          <span className="sb-title">地形剖面与第一菲涅耳椭球</span>
        </div>
        <div className="sb-h-r">
          <button
            type="button"
            className="ibtn sm"
            onClick={() => {
              patch({h1:target,h2:target});
              setLockEqual(true);
            }}
            disabled={target>150}
            title="自动计算满足当前净空判据的最低等高塔"
          >
            <Sparkles size={13} />
            求最低等高塔
          </button>
          <button
            type="button"
            className={`ibtn sm${justWritten ? ' on' : ''}`}
            onClick={handleWriteBudget}
          >
            <Layers size={13} />
            {justWritten ? '已写入链路预算 ✓' : '写入链路预算'}
          </button>
        </div>
      </div>

      <HardwareSpecimenStrip
        specimen={SANDBOX_HARDWARE.S3FresnelProfile}
        variant="sandbox"
        liveStatus={`频点 ${freqGhz.toFixed(1)} GHz · 跨距 ${dKm.toFixed(1)} km · 塔高 ${h1.toFixed(1)} m / ${h2.toFixed(1)} m · 最差净空比 ${(evalData.worst.ratio * 100).toFixed(0)}% r₁`}
      />

      <div className="r9-state" data-no-math="true">
        <button type="button" className="ibtn sm" onClick={() => {
          replace(defaults.W1); setLockEqual(true); setShowHigherZones(false); setShowExactEllipsoid(false);
        }}>复位到 45 m 双塔</button>
        <span>最差点 {evalData.worst.xKm.toFixed(2)} km · 净空 {evalData.worst.hcM.toFixed(2)} m · 要求 {(criterionFrac * evalData.worst.r1M).toFixed(2)} m</span>
      </div>
      {/* Terrain presets + model toggles */}
      <div className="sb-ctrl" style={{ borderBottom: '1px solid var(--c-rule)' }}>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, width: '100%', alignItems: 'center' }}>
          {TERRAIN_OPTIONS.map((opt) => (
            <button
              key={opt.id}
              type="button"
              className={`ibtn sm${preset === opt.id ? ' on' : ''}`}
              onClick={() => patch({preset:opt.id})}
            >
              {opt.id==='ridge_12km_35m'? (0.3*dKm).toFixed(1)+' km 处 35 m 山脊':opt.label}
            </button>
          ))}
          <span style={{ width: 1, height: 18, background: 'var(--c-rule2)', margin: '0 4px' }} />
          {([
            { id: 'single', label: '单刃形' },
            { id: 'bullington', label: 'Bullington' },
            { id: 'deygout', label: 'Deygout 多刃' },
          ] as const).map((m) => (
            <button
              key={m.id}
              type="button"
              className={`ibtn sm${diffractionModel === m.id ? ' on' : ''}`}
              onClick={() => patch({diffractionModel:m.id})}
            >
              {m.label}
            </button>
          ))}
        </div>
      </div>

      {/* Sliders */}
      <div className="sb-ctrl">
        <div className="ctrl-item">
          <div className="ctrl-top">
            <span>工作频率 f</span>
            <span className="num">{freqGhz >= 1 ? `${freqGhz.toFixed(2)} GHz` : `${(freqGhz * 1000).toFixed(0)} MHz`}</span>
          </div>
          <input type="range" min={0.1} max={30} step={0.1} aria-label="微波工作频率 GHz" value={freqGhz} onChange={(e) => patch({freqGhz:Number(e.target.value)})} />
        </div>

        <div className="ctrl-item">
          <div className="ctrl-top">
            <span>路径长度 d</span>
            <span className="num">{dKm.toFixed(0)} km</span>
          </div>
          <input type="range" min={2} max={80} step={1} aria-label="微波路径长度 km" value={dKm} onChange={(e) => patch({dKm:Number(e.target.value)})} />
        </div>

        <div className="ctrl-item">
          <div className="ctrl-top">
            <span>左塔高 h₁ {lockEqual ? '（联动）' : ''}</span>
            <span className="num">{h1.toFixed(1)} m</span>
          </div>
          <input type="range" min={0} max={150} step={0.5} aria-label="左塔高度 m" value={h1} onChange={(e) => updateH1(Number(e.target.value))} />
        </div>

        <div className="ctrl-item">
          <div className="ctrl-top">
            <span>右塔高 h₂</span>
            <span className="num">{h2.toFixed(1)} m</span>
          </div>
          <input type="range" min={0} max={150} step={0.5} aria-label="右塔高度 m" value={h2} onChange={(e) => updateH2(Number(e.target.value))} />
        </div>

        <div className="ctrl-item" style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 5, alignItems: 'center' }}>
          <button type="button" className={`ibtn sm${lockEqual ? ' on' : ''}`} onClick={() => { if (!lockEqual) patch({h2:h1}); setLockEqual(!lockEqual); }}>
            等高联动
          </button>
          {[
            { l: 'k_e=2/3', v: 2 / 3 },
            { l: '1', v: 1 },
            { l: '4/3', v: 4 / 3 },
          ].map((k) => (
            <button
              key={k.l}
              type="button"
              className={`ibtn sm${Math.abs(ke - k.v) < 0.03 ? ' on' : ''}`}
              onClick={() => patch({ke:k.v})}
            >
              {k.l}
            </button>
          ))}
          <button
            type="button"
            className={`ibtn sm${criterionFrac === 0.6 ? ' on' : ''}`}
            onClick={() => patch({criterionFrac:criterionFrac===0.6?1:0.6})}
          >
            判据 {criterionFrac.toFixed(1)} r₁
          </button>
          <button type="button" className={`ibtn sm${showHigherZones ? ' on' : ''}`} onClick={() => setShowHigherZones((v) => !v)}>
            2/3 区
          </button>
          <button type="button" className={`ibtn sm${showExactEllipsoid ? ' on' : ''}`} onClick={() => setShowExactEllipsoid((v) => !v)}>
            A2 精确椭球
          </button>
        </div>
      </div>

      {/* Custom terrain editor when 'custom' selected */}
      {preset === 'custom' && (
        <div
          style={{
            padding: '10px 14px',
            borderBottom: '1px solid var(--c-rule)',
            background: 'var(--c-sunk)',
            display: 'flex',
            flexWrap: 'wrap',
            gap: 12,
            alignItems: 'center',
          }}
        >
          <span style={{ fontSize: 12, fontWeight: 600, color: 'var(--c-ink2)' }}>自定义山丘节点高度（m）：</span>
          {customPts.slice(1, -1).map((pt, idx) => (
            <label key={idx} style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 11, fontFamily: 'var(--f-mono)' }}>
              <span>{(pt.xFrac * dKm).toFixed(0)}km:</span>
              <input
                type="range"
                min={0}
                max={70}
                step={1}
                value={pt.hM}
                style={{ width: 68 }}
                onChange={(e) => {
                  const val = Number(e.target.value);
                  patch({customPts:customPts.map((p,i)=>i===idx+1?{...p,hM:val}:p)});
                }}
              />
              <span>{pt.hM}m</span>
            </label>
          ))}
        </div>
      )}

      <div className="sb-b" style={{ padding: 14 }}>
        <div className="ch9-verdict" data-no-math="true">
          <strong>距左端 {evalData.worst.xKm.toFixed(2)} km 处，{evalData.status==='clear'?'余隙达标':evalData.status==='blocked'?'视线已被挡住':'能通视，净空仍不足'}</strong>
          <div>视线高 {evalData.worst.losM.toFixed(2)} m，减去地形 {evalData.worst.terrainM.toFixed(2)} m 和地球凸起 {evalData.worst.bulgeM.toFixed(2)} m，
            还剩 <b>{evalData.worst.hcM.toFixed(2)} m</b>。这里至少需要 {criterionFrac} × {evalData.worst.r1M.toFixed(2)} = <b>{(criterionFrac*evalData.worst.r1M).toFixed(2)} m</b>。
            {target>150?'最低等高塔超过 150 m，请缩短跨度或调整站址。':lockEqual?
              h1<target?'等高联动时，视线与两塔上升相同的高度。':h1>target?'按半米取整，两塔各还能降 '+(h1-target).toFixed(1)+' m。':'再降半米试试，哪一条虚线会先碰到山顶？'
              :'两座塔分开调节。试着只提高离最差点更近的一座，观察另一端。'}
          </div>
          <small>拖动蓝色塔顶，按住 Shift 可微调 0.1 m。斜线表示地形与地球凸起进入第一区的部分，虚线标出净空判据。
          {preset==='custom'?'沿竖直方向拖动橙点来重塑地形。':''}</small>
        </div>

        <details className="r9-tuning">
          <summary>换成距左端 12 km 的 35 m 山脊。额外 15 m 塔材给哪一端？</summary>
          <div className="r9-state" data-no-math="true">
            <span>6 GHz · 40 km · 标准大气。以下三组只改变试调值，已采用方案保留。</span>
            {(['neither', 'left', 'right'] as const).map((side, i) =>
              <button type="button" key={side} className="ibtn sm" onClick={() => {
                replace(ridgeTrial(side)); setLockEqual(side === 'neither'); setShowExactEllipsoid(false);
              }}>{['两端各 57 m', '左塔加到 72 m', '右塔加到 72 m'][i]}</button>)}
          </div>
        </details>
        {/* Main Terrain Profile Instrument */}
        <TerrainProfile
          evalData={evalData}
          dKm={dKm}
          h1M={h1}
          h2M={h2}
          showHigherZones={showHigherZones}
          showExactEllipsoid={showExactEllipsoid}
          criterionFrac={criterionFrac}
          customPoints={preset==='custom'?customPts:undefined}
          onDragPoint={(idx,hM)=>patch({customPts:customPts.map((p,i)=>i===idx?{...p,hM}:p)})}
          onDragH1={updateH1}
          onDragH2={updateH2}
        />

        {/* Linked Clearance Ratio Strip h_c(x) / r_1(x) */}
        <svg
          viewBox={`0 0 ${stripW} ${stripH}`}
          style={{ width: '100%', height: 'auto', display: 'block', marginTop: 8, background: 'var(--c-paper)', borderRadius: 4, border: '1px solid var(--c-rule)' }}
          role="img"
          aria-label="沿程归一化余隙比 h_c/r_1 剖面图"
        >
          {/* Danger zone below criterion */}
          <rect
            x={sPadL}
            y={yForRatio(criterionFrac)}
            width={sPlotW}
            height={Math.max(0, yForRatio(rMin) - yForRatio(criterionFrac))}
            fill="var(--c-grating)"
            fillOpacity="0.06"
          />
          {/* 0.6 r1 criterion line */}
          <line
            x1={sPadL}
            y1={yForRatio(criterionFrac)}
            x2={sPadL + sPlotW}
            y2={yForRatio(criterionFrac)}
            stroke="var(--c-beam)"
            strokeWidth="1.2"
            strokeDasharray="5 3"
          />
          <text x={sPadL - 6} y={yForRatio(criterionFrac) + 3.5} textAnchor="end" fontSize="10" fontFamily="var(--f-mono)" fill="var(--c-beam)">
            {criterionFrac.toFixed(1)}r₁
          </text>
          {/* 0 LoS grazing line */}
          <line x1={sPadL} y1={yForRatio(0)} x2={sPadL + sPlotW} y2={yForRatio(0)} stroke="var(--c-warn)" strokeWidth="1" strokeDasharray="2 3" />
          <text x={sPadL - 6} y={yForRatio(0) + 3.5} textAnchor="end" fontSize="10" fontFamily="var(--f-mono)" fill="var(--c-warn)">
            0
          </text>

          <path d={stripPath} fill="none" stroke="var(--c-ink)" strokeWidth="1.7" />

          {/* Worst point dot */}
          <circle
            cx={sPadL + (evalData.worst.xKm / dKm) * sPlotW}
            cy={yForRatio(Math.max(rMin, Math.min(rMax, evalData.worst.ratio)))}
            r="4"
            fill={evalData.passCriterion ? 'var(--c-ok)' : 'var(--c-warn)'}
          />
          <text x={sPadL} y={16} fontSize="10.5" fontFamily="var(--f-mono)" fill="var(--c-ink2)">
            沿程余隙比 h_c(x) / r₁(x)（最差位置 x = {evalData.worst.xKm.toFixed(1)} km）
          </text>
        </svg>

        {/* Readout strip */}
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))',
            gap: 8,
            marginTop: 12,
          }}
        >
          <div className="ro">
            <div className="ro-k">中点第一菲涅耳半径 r₁</div>
            <div className="ro-v num">{evalData.mid.r1M.toFixed(2)} m</div>
            <div style={{ fontSize: 11, color: 'var(--c-ink3)' }}>中点凸起 {evalData.mid.bulgeM.toFixed(2)} m</div>
          </div>

          <div className="ro">
            <div className="ro-k">最差余隙 h_c / r₁</div>
            <div
              className="ro-v num"
              style={{
                color:
                  evalData.status === 'clear'
                    ? 'var(--c-ok)'
                    : evalData.status === 'grazing'
                      ? 'var(--c-geom)'
                      : 'var(--c-warn)',
              }}
            >
              {evalData.worst.hcM.toFixed(2)} m ({evalData.worst.ratio.toFixed(3)} r₁)
            </div>
            <div style={{ fontSize: 11, color: 'var(--c-ink3)' }}>
              {evalData.status === 'clear'
                ? `满足 ≥ ${criterionFrac.toFixed(1)} r₁ 净空`
                : evalData.status === 'grazing'
                  ? '看得见，但侵入菲涅耳区！'
                  : '几何视线被挡住'}
            </div>
          </div>

          <div className="ro">
            <div className="ro-k">绕射参数 ν 与附加损耗 J</div>
            <div className="ro-v num" style={{ color: evalData.diffLossDb > 1 ? 'var(--c-warn)' : 'var(--c-ok)' }}>
              ν = {evalData.nu.toFixed(3)} · J = {evalData.diffLossDb.toFixed(2)} dB
            </div>
            <div style={{ fontSize: 11, color: 'var(--c-ink3)' }}>
              {diffractionModel === 'single' ? '单刃精确积分' : diffractionModel === 'bullington' ? 'Bullington 等效单刃' : 'Deygout 多刃形'}
            </div>
          </div>

          <div className="ro">
            <div className="ro-k">路径总损耗（L_fs + J）</div>
            <div className="ro-v num">{evalData.totalLossDb.toFixed(2)} dB</div>
            <div style={{ fontSize: 11, color: 'var(--c-ink3)' }}>L_fs = {evalData.fsplDb.toFixed(2)} dB</div>
          </div>
        </div>
      </div>
      <DesignActions route="W1" />
    </div>
      </MathProse>
  );
}
