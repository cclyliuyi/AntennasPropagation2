import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  ClipboardCheck,
  Copy,
  Download,
  Layers,
  ShieldAlert,
} from 'lucide-react';
import { evaluateMechanisms } from '../../kernel/propGround/mechanisms.ts';
import { earthBulgeM, losDistanceKm } from '../../kernel/propGround/horizon.ts';
import {
  evaluateProfile,
  solveOptimalAsymmetricTowers,
  type TerrainPresetId,
} from '../../kernel/propGround/profile.ts';
import { evaluateTwoRay } from '../../kernel/propGround/tworay.ts';
import { evaluateGroundWave, validGroundWaveRangeKm } from '../../kernel/propGround/groundwave.ts';
import { GROUND_PRESETS, type GroundPresetId } from '../../kernel/propGround/groundrefl.ts';
import { knifeEdgeLossDb, nuFromFreqKm } from '../../kernel/propGround/knifeedge.ts';
import { TerrainProfile } from './TerrainProfile.tsx';
import type { GroundBudgetSlot } from './LinkBudgetWaterfall.tsx';
import { MathProse } from '../RichText.tsx';
import { WorkshopVisualShowcase } from '../WorkshopVisualShowcase.tsx';

type WorkshopMode = 'microwave_relay' | 'suburban_tworay' | 'mw_groundwave';

interface Ch09WorkshopProps {
  onWriteBudget: (slot: GroundBudgetSlot) => void;
  onChallengeScore?: (challengeId: string, score: number) => void;
  challengeScores?: Record<string, number>;
}

export function Ch09Workshop({
  onWriteBudget,
  onChallengeScore,
  challengeScores = {},
}: Ch09WorkshopProps) {
  const [mode, setMode] = useState<WorkshopMode>('microwave_relay');

  // Shared editable link parameters
  const [freqMhz, setFreqMhz] = useState<number>(6000);
  const [dKm, setDKm] = useState<number>(40);
  const [h1, setH1] = useState<number>(45);
  const [h2, setH2] = useState<number>(45);
  const [ke, setKe] = useState<number>(4 / 3);
  const [terrain, setTerrain] = useState<TerrainPresetId>('hill_mid_20m');
  const [groundId, setGroundId] = useState<GroundPresetId>('average');
  const [pol, setPol] = useState<'v' | 'h'>('v');
  const [pKw, setPKw] = useState<number>(10);
  const [copied, setCopied] = useState<boolean>(false);
  const [justWritten, setJustWritten] = useState<boolean>(false);

  // Challenge C1 interactive optimizer state
  const [c1H1, setC1H1] = useState<number>(65);
  const [c1H2, setC1H2] = useState<number>(65);
  const [c1Msg, setC1Msg] = useState<string | null>(null);

  // Challenges C2–C4 answers
  const [c2Ans, setC2Ans] = useState<string>('');
  const [c2Res, setC2Res] = useState<string | null>(null);
  const [c3Ans, setC3Ans] = useState<string>('');
  const [c3Res, setC3Res] = useState<string | null>(null);
  const [c4Ans, setC4Ans] = useState<string>('');
  const [c4Res, setC4Res] = useState<string | null>(null);

  const loadPreset = (id: 'W1' | 'W2' | 'W3') => {
    if (id === 'W1') {
      setMode('microwave_relay');
      setFreqMhz(6000);
      setDKm(40);
      setTerrain('ridge_12km_35m');
      setH1(74);
      setH2(28);
      setKe(4 / 3);
      setGroundId('average');
      setPol('v');
    } else if (id === 'W2') {
      setMode('suburban_tworay');
      setFreqMhz(900);
      setDKm(10);
      setTerrain('flat');
      setH1(30);
      setH2(1.5);
      setKe(4 / 3);
      setGroundId('average');
      setPol('v');
    } else {
      setMode('mw_groundwave');
      setFreqMhz(1.0);
      setDKm(50);
      setTerrain('flat');
      setH1(30);
      setH2(2);
      setKe(4 / 3);
      setGroundId('average');
      setPol('v');
      setPKw(10);
    }
  };

  const freqHz = freqMhz * 1e6;

  // Node 1: Mechanism evaluation
  const mech = useMemo(
    () =>
      evaluateMechanisms({
        freqHz,
        dKm,
        ground: groundId === 'sea' ? 'sea' : 'land',
        htM: h1,
        hrM: h2,
      }),
    [freqHz, dKm, groundId, h1, h2],
  );

  // Node 2: Horizon & Bulge under standard (4/3) and worst-case (2/3)
  const los43 = useMemo(() => losDistanceKm(h1, h2, 4 / 3), [h1, h2]);
  const los23 = useMemo(() => losDistanceKm(h1, h2, 2 / 3), [h1, h2]);
  const bulgeMid = useMemo(() => earthBulgeM(dKm / 2, dKm / 2, ke), [dKm, ke]);

  // Node 3: Fresnel profile evaluation (standard ke and worst-case ke=2/3)
  const prof = useMemo(
    () =>
      evaluateProfile({
        preset: terrain,
        dKm,
        freqHz,
        h1M: h1,
        h2M: h2,
        ke,
        criterionFrac: 0.6,
      }),
    [terrain, dKm, freqHz, h1, h2, ke],
  );
  const prof23 = useMemo(
    () =>
      evaluateProfile({
        preset: terrain,
        dKm,
        freqHz,
        h1M: h1,
        h2M: h2,
        ke: 2 / 3,
        criterionFrac: 0,
      }),
    [terrain, dKm, freqHz, h1, h2],
  );

  // Node 4: Two-ray & Ground-wave evaluators
  const twoRay = useMemo(
    () =>
      evaluateTwoRay({
        dM: dKm * 1000,
        htM: Math.max(0.5, h1),
        hrM: Math.max(0.5, h2),
        freqHz,
        groundId,
        pol,
      }),
    [dKm, h1, h2, freqHz, groundId, pol],
  );

  const gPreset = GROUND_PRESETS[groundId === 'ideal_grazing' ? 'average' : groundId];
  const gw = useMemo(
    () =>
      evaluateGroundWave({
        freqMhz: Math.max(0.05, freqMhz),
        epsR: gPreset.epsR,
        sigma: gPreset.sigma,
        pKw,
        dKm,
      }),
    [freqMhz, gPreset, pKw, dKm],
  );

  // Physics Interceptors (Deterministic, zero hallucination!)
  const interceptors = useMemo(() => {
    const list: Array<{ title: string; detail: string; severity: 'warn' | 'approx' }> = [];
    if (mode === 'microwave_relay' && prof.worst.ratio >= 0 && prof.worst.ratio < 0.6) {
      list.push({
        title: '物理约束提示：光学通视不等于无菲涅耳遮挡',
        detail: `视线虽然未被几何遮挡（h_c = +${prof.worst.hcM.toFixed(2)} m），但最差余隙仅 ${prof.worst.ratio.toFixed(3)} r₁（低于 0.6 r₁），第一菲涅耳区已被侵入，实际绕射损耗已达 ${prof.diffLossDb.toFixed(2)} dB！`,
        severity: 'warn',
      });
    } else if (mode === 'microwave_relay' && prof.worst.ratio < 0) {
      list.push({
        title: '几何视线被地形+地球凸起阻断',
        detail: `在 x = ${prof.worst.xKm.toFixed(1)} km 处余隙为 ${prof.worst.hcM.toFixed(2)} m（ν = ${prof.nu.toFixed(2)}），绕射损耗 ${prof.diffLossDb.toFixed(2)} dB，必须加高塔架或改用绕射余量设计。`,
        severity: 'warn',
      });
    }
    if (mode === 'microwave_relay' && prof.passCriterion && prof23.worst.hcM < 0) {
      list.push({
        title: '次折射风险（k_e = 2/3）',
        detail: `标准大气 k_e=4/3 下余隙达标，但当大气降至 k_e=2/3 时，中点地球凸起翻倍，最差余隙跌至 ${prof23.worst.hcM.toFixed(1)} m（产生 ${prof23.diffLossDb.toFixed(1)} dB 附加衰减）。`,
        severity: 'warn',
      });
    }
    if (mode === 'suburban_tworay' && dKm * 1000 > 1.5 * twoRay.breakpointM) {
      list.push({
        title: '物理约束提示：远区双径不可套用自由空间模型',
        detail: `当前距离 ${dKm.toFixed(1)} km 已远超断点距离 d_bp = ${twoRay.breakpointM.toFixed(0)} m，链路已进入远区 d⁴ 衰减区：相比自由空间多出 +${twoRay.excessLossDb.toFixed(2)} dB 地面相消损耗！`,
        severity: 'warn',
      });
    }
    if (mode === 'mw_groundwave' && !gw.inValidRange) {
      list.push({
        title: '物理约束提示：平地诺顿模型已超出适用距离范围',
        detail: `当前距离 ${dKm.toFixed(1)} km 已超过平地适用上限 d_max = ${gw.validMaxKm.toFixed(1)} km（80 / ∛f_MHz），必须切换到 ITU-R P.368 球面绕射曲线。`,
        severity: 'approx',
      });
    }
    return list;
  }, [mode, prof, prof23, dKm, twoRay, gw]);

  // Ground contribution delta for Link Budget Waterfall
  const budgetDeltaDb =
    mode === 'microwave_relay'
      ? -prof.diffLossDb
      : mode === 'suburban_tworay'
        ? -twoRay.excessLossDb
        : gw.ADb;

  const handleWriteBudget = () => {
    onWriteBudget({
      deltaDb: budgetDeltaDb,
      label:
        mode === 'microwave_relay'
          ? '综合实验：地形与菲涅耳余隙损耗'
          : mode === 'suburban_tworay'
            ? '综合实验：双径地面附加损耗'
            : '综合实验：地表面波诺顿衰减',
      modelName:
        mode === 'microwave_relay'
          ? '单刃形绕射 + 0.6 r₁ 校核'
          : mode === 'suburban_tworay'
            ? '平地双径精确模型'
            : '诺顿平地表面波',
      sourceSandbox: 'W',
      sourceAnchor: '#ch09-w',
      snapshotSummary: `${freqMhz >= 1000 ? `${(freqMhz / 1000).toFixed(1)} GHz` : `${freqMhz} MHz`} · ${dKm} km · h=${h1}/${h2} m`,
      fsplDb: mode === 'suburban_tworay' ? twoRay.fsplDb : prof.fsplDb,
      linkTitle: `综合设计方案：${mode === 'microwave_relay' ? '微波接力' : mode === 'suburban_tworay' ? '双径近地' : '中波地波'} · ${dKm} km`,
    });
    setJustWritten(true);
    setTimeout(() => setJustWritten(false), 1800);
  };

  // Markdown report generator (Node 6)
  const markdownReport = useMemo(() => {
    const fStr = freqMhz >= 1000 ? `${(freqMhz / 1000).toFixed(2)} GHz` : `${freqMhz.toFixed(2)} MHz`;
    return [
      `# 链路路径勘察报告（第 9 章：自由空间与近地传播）`,
      ``,
      `## 1. 场景与主导传播机制`,
      `- 链路类型：${mode === 'microwave_relay' ? '视距微波接力' : mode === 'suburban_tworay' ? '近地蜂窝双径' : '中/低频地表面波'}`,
      `- 工作频率：${fStr}；路径距离：${dKm} km；塔高：h₁ = ${h1} m，h₂ = ${h2} m`,
      `- 计算引擎判定主导机制：**${mech.dominantLabel}**（参考 4/3 无线电视距 ${los43.toFixed(1)} km，次折射 2/3 视距 ${los23.toFixed(1)} km）`,
      ``,
      `## 2. 关键电磁校核数据`,
      mode === 'microwave_relay'
        ? [
            `- 中点第一菲涅耳半径 r₁ = ${prof.mid.r1M.toFixed(2)} m，中点地球凸起 b = ${bulgeMid.toFixed(2)} m（k_e = ${ke.toFixed(2)}）`,
            `- 最差余隙位置 x = ${prof.worst.xKm.toFixed(1)} km：h_c = ${prof.worst.hcM.toFixed(2)} m（${prof.worst.ratio.toFixed(3)} r₁）`,
            `- 绕射参数 ν = ${prof.nu.toFixed(3)}，附加绕射损耗 J = ${prof.diffLossDb.toFixed(2)} dB，自由空间损耗 L_fs = ${prof.fsplDb.toFixed(2)} dB`,
            `- k_e = 2/3 恶劣大气校核：最差余隙 ${prof23.worst.hcM.toFixed(2)} m（绕射损耗 ${prof23.diffLossDb.toFixed(2)} dB）`,
          ].join('\n')
        : mode === 'suburban_tworay'
          ? [
              `- 双径断点距离 d_bp = ${twoRay.breakpointM.toFixed(1)} m，穿越距离 d_cross = ${twoRay.crossoverM.toFixed(0)} m`,
              `- 自由空间损耗 L_fs = ${twoRay.fsplDb.toFixed(2)} dB，双径总损耗 L_2ray = ${twoRay.pathLossDb.toFixed(2)} dB`,
              `- 相对自由空间附加损耗：${twoRay.excessLossDb >= 0 ? '+' : ''}${twoRay.excessLossDb.toFixed(2)} dB（${twoRay.regime === 'd4' ? '远区 d⁴ 衰减区' : '干涉区'}）`,
            ].join('\n')
          : [
              `- 地质：${gPreset.label}（ε_r = ${gPreset.epsR}, σ = ${gPreset.sigma} S/m），功率 P_t = ${pKw} kW`,
              `- 数值距离 p = ${gw.p.toFixed(2)}，衰减因子 A = ${gw.A.toFixed(4)}（${gw.ADb.toFixed(2)} dB）`,
              `- 场强 E = ${gw.eMvPerM.toFixed(3)} mV/m（${gw.eDbuvPerM.toFixed(1)} dBμV/m）；平地适用上限 ${gw.validMaxKm.toFixed(1)} km（${gw.inValidRange ? '域内有效' : '超域需球面修正'}）`,
            ].join('\n'),
      ``,
      `## 3. 链路预算「地面/遮挡」槽位写入值`,
      `- 写入贡献：**${budgetDeltaDb >= 0 ? '+' : ''}${budgetDeltaDb.toFixed(2)} dB**`,
      interceptors.length > 0 ? `- 工程风险提示：${interceptors.map((x) => x.title).join('；')}` : `- 工程风险提示：当前配置通过物理边界校核`,
    ].join('\n');
  }, [mode, freqMhz, dKm, h1, h2, mech, los43, los23, prof, prof23, bulgeMid, ke, twoRay, gPreset, pKw, gw, budgetDeltaDb, interceptors]);

  const handleCopyReport = async () => {
    try {
      await navigator.clipboard.writeText(markdownReport);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // ignore clipboard errors in restricted frames
    }
  };

  const handleDownloadReport = () => {
    const blob = new Blob([markdownReport], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'ch09-link-path-survey-report.md';
    a.click();
    URL.revokeObjectURL(url);
  };

  // Challenge C1 live evaluator (6 GHz, 40 km, ridge at 12 km height 35 m)
  const c1Opt = useMemo(
    () =>
      solveOptimalAsymmetricTowers({
        preset: 'ridge_12km_35m',
        dKm: 40,
        freqHz: 6e9,
        minH: 10,
        maxH: 120,
        step: 0.5,
      }),
    [],
  );
  const c1Eval43 = useMemo(
    () =>
      evaluateProfile({
        preset: 'ridge_12km_35m',
        dKm: 40,
        freqHz: 6e9,
        h1M: c1H1,
        h2M: c1H2,
        ke: 4 / 3,
        criterionFrac: 0.6,
      }),
    [c1H1, c1H2],
  );
  const c1Eval23 = useMemo(
    () =>
      evaluateProfile({
        preset: 'ridge_12km_35m',
        dKm: 40,
        freqHz: 6e9,
        h1M: c1H1,
        h2M: c1H2,
        ke: 2 / 3,
        criterionFrac: 0,
      }),
    [c1H1, c1H2],
  );

  const checkC1 = () => {
    const pass43 = c1Eval43.passCriterion;
    const pass23 = c1Eval23.worst.hcM >= -0.05;
    const sum = c1H1 + c1H2;
    if (!pass43 || !pass23) {
      setC1Msg(
        `未达标：k_e=4/3 最差余隙 ${c1Eval43.worst.ratio.toFixed(2)} r₁（需 ≥0.60），k_e=2/3 最差余隙 ${c1Eval23.worst.hcM.toFixed(1)} m（需 ≥0 m）。提示：障碍物在 12 km 靠近左塔，抬高左塔比抬高右塔省钢材得多！`,
      );
      return;
    }
    if (sum <= c1Opt.totalM + 6) {
      setC1Msg(
        `挑战 C1 满分通过！双大气校核全过，总塔高 ${sum.toFixed(1)} m（接近非对称最优解 ${c1Opt.h1M} + ${c1Opt.h2M} = ${c1Opt.totalM} m，比等高塔省下约 20 m 钢塔）。`,
      );
      onChallengeScore?.('C1', 100);
    } else {
      setC1Msg(
        `双大气校核通过，但总塔高 ${sum.toFixed(1)} m 偏高（理论非对称最优约 ${c1Opt.totalM} m）。试着提高近山侧左塔 h₁、降低远山侧右塔 h₂！`,
      );
      onChallengeScore?.('C1', 75);
    }
  };

  // Reference numbers for C2–C4
  const c2Ref = useMemo(
    () => evaluateTwoRay({ dM: 5000, htM: 30, hrM: 1.5, freqHz: 900e6, groundId: 'ideal_grazing' }),
    [],
  );
  const c3Low = useMemo(() => knifeEdgeLossDb(nuFromFreqKm(30, 5, 5, 450e6)), []);
  const c3High = useMemo(() => knifeEdgeLossDb(nuFromFreqKm(30, 5, 5, 3.5e9)), []);
  const c4ValidMax = validGroundWaveRangeKm(1.0);

  return (
    <MathProse>
    <div className="wide" id="ch09-w" style={{ display: 'flex', flexDirection: 'column', gap: 22 }}>
      {/* Main 6-Node Decision Canvas */}
      <div className="sb">
        <div className="sb-h">
          <div className="sb-h-l">
            <span className="sb-tag">9.W · 路径勘察综合实验</span>
            <span className="sb-title">六节点工程决策画布：从场景选型到链路预算与勘察报告</span>
          </div>
          <div className="sb-h-r">
            <button type="button" className="ibtn sm" onClick={() => loadPreset('W1')}>
              W1 6 GHz 微波接力
            </button>
            <button type="button" className="ibtn sm" onClick={() => loadPreset('W2')}>
              W2 900 MHz 郊区双径
            </button>
            <button type="button" className="ibtn sm" onClick={() => loadPreset('W3')}>
              W3 1 MHz 中波地波
            </button>
            <button
              type="button"
              className={`ibtn sm${justWritten ? ' on' : ''}`}
              onClick={handleWriteBudget}
            >
              <Layers size={13} />
              {justWritten ? '已写入瀑布图 ✓' : '写入链路预算'}
            </button>
          </div>
        </div>

        {/* Mode selector + editable inputs */}
        <div className="sb-ctrl">
          <div className="ctrl-item" style={{ flexDirection: 'row', gap: 6, flexWrap: 'wrap', alignItems: 'center' }}>
            {([
              { id: 'microwave_relay', label: '模式 A：视距与菲涅耳剖面' },
              { id: 'suburban_tworay', label: '模式 B：平地双径近地' },
              { id: 'mw_groundwave', label: '模式 C：低/中频地表面波' },
            ] as const).map((m) => (
              <button
                key={m.id}
                type="button"
                className={`ibtn sm${mode === m.id ? ' on' : ''}`}
                onClick={() => {
                  setMode(m.id);
                  if (m.id === 'mw_groundwave' && freqMhz > 30) setFreqMhz(1.0);
                  if (m.id === 'microwave_relay' && freqMhz < 100) setFreqMhz(6000);
                  if (m.id === 'suburban_tworay' && freqMhz < 100) setFreqMhz(900);
                }}
              >
                {m.label}
              </button>
            ))}
          </div>

          <div className="ctrl-item">
            <div className="ctrl-top">
              <span>频率 f</span>
              <span className="num">{freqMhz >= 1000 ? `${(freqMhz / 1000).toFixed(2)} GHz` : `${freqMhz.toFixed(1)} MHz`}</span>
            </div>
            <input
              type="range"
              min={mode === 'mw_groundwave' ? 0.2 : 100}
              max={mode === 'mw_groundwave' ? 15 : 15000}
              step={mode === 'mw_groundwave' ? 0.1 : 50}
              value={freqMhz}
              onChange={(e) => setFreqMhz(Number(e.target.value))}
            />
          </div>

          <div className="ctrl-item">
            <div className="ctrl-top">
              <span>路径距离 d</span>
              <span className="num">{dKm.toFixed(1)} km</span>
            </div>
            <input
              type="range"
              min={1}
              max={mode === 'mw_groundwave' ? 200 : 60}
              step={0.5}
              value={dKm}
              onChange={(e) => setDKm(Number(e.target.value))}
            />
          </div>

          {mode !== 'mw_groundwave' ? (
            <>
              <div className="ctrl-item">
                <div className="ctrl-top">
                  <span>左/发塔高 h₁</span>
                  <span className="num">{h1.toFixed(1)} m</span>
                </div>
                <input type="range" min={1} max={120} step={0.5} value={h1} onChange={(e) => setH1(Number(e.target.value))} />
              </div>
              <div className="ctrl-item">
                <div className="ctrl-top">
                  <span>右/收塔高 h₂</span>
                  <span className="num">{h2.toFixed(1)} m</span>
                </div>
                <input type="range" min={1} max={120} step={0.5} value={h2} onChange={(e) => setH2(Number(e.target.value))} />
              </div>
            </>
          ) : (
            <div className="ctrl-item">
              <div className="ctrl-top">
                <span>发射功率 P_t</span>
                <span className="num">{pKw} kW</span>
              </div>
              <input type="range" min={1} max={100} step={1} value={pKw} onChange={(e) => setPKw(Number(e.target.value))} />
            </div>
          )}
        </div>

        <div className="sb-b" style={{ padding: 14, display: 'flex', flexDirection: 'column', gap: 12 }}>
          <WorkshopVisualShowcase
            chapter={9}
            caseId={mode === 'microwave_relay' ? 'W1' : mode === 'suburban_tworay' ? 'W2' : 'W3'}
            liveMetrics={[
              {
                label: '频率',
                value: freqMhz >= 1000 ? `${(freqMhz / 1000).toFixed(2)} GHz` : `${freqMhz.toFixed(1)} MHz`,
              },
              { label: '路径距离', value: `${dKm.toFixed(1)} km` },
              { label: '发/收塔高', value: `${h1.toFixed(0)} / ${h2.toFixed(0)} m` },
              { label: '地面槽位', value: `${budgetDeltaDb >= 0 ? '+' : ''}${budgetDeltaDb.toFixed(1)} dB` },
            ]}
          />

          {/* Physics Interceptors Banner */}
          {interceptors.map((it, idx) => (
            <div
              key={idx}
              style={{
                padding: '10px 12px',
                borderRadius: 8,
                border: `1.5px solid ${it.severity === 'warn' ? 'var(--c-warn)' : 'var(--c-approx)'}`,
                background:
                  it.severity === 'warn'
                    ? 'color-mix(in srgb, var(--c-warn) 8%, var(--c-panel))'
                    : 'var(--c-sunk)',
                display: 'flex',
                alignItems: 'flex-start',
                gap: 9,
                fontSize: 12.5,
                lineHeight: '20px',
              }}
            >
              {it.severity === 'warn' ? (
                <ShieldAlert size={16} style={{ color: 'var(--c-warn)', flexShrink: 0, marginTop: 2 }} />
              ) : (
                <AlertTriangle size={16} style={{ color: 'var(--c-approx)', flexShrink: 0, marginTop: 2 }} />
              )}
              <div>
                <strong style={{ color: it.severity === 'warn' ? 'var(--c-warn)' : 'var(--c-approx)' }}>
                  {it.title}：
                </strong>
                <span>{it.detail}</span>
              </div>
            </div>
          ))}

          {/* 6-Node Decision Pipeline Grid */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: 10 }}>
            <div className="ro">
              <div className="ro-k">节点 1 · 主导机制</div>
              <div className="ro-v" style={{ color: 'var(--c-beam)' }}>{mech.dominantLabel}</div>
              <div style={{ fontSize: 11, color: 'var(--c-ink3)' }}>{mech.typicalServices[0]}</div>
            </div>

            <div className="ro">
              <div className="ro-k">节点 2 · 视距与大气校核</div>
              <div className="ro-v num">
                4/3: {los43.toFixed(1)} km · 2/3: {los23.toFixed(1)} km
              </div>
              <div style={{ fontSize: 11, color: 'var(--c-ink3)' }}>中点地球凸起 b = {bulgeMid.toFixed(1)} m</div>
            </div>

            <div className="ro">
              <div className="ro-k">节点 3 · 菲涅耳 / 绕射</div>
              <div className="ro-v num" style={{ color: prof.passCriterion ? 'var(--c-ok)' : 'var(--c-warn)' }}>
                {prof.worst.ratio.toFixed(2)} r₁ · J = {prof.diffLossDb.toFixed(2)} dB
              </div>
              <div style={{ fontSize: 11, color: 'var(--c-ink3)' }}>中点 r₁ = {prof.mid.r1M.toFixed(1)} m</div>
            </div>

            <div className="ro">
              <div className="ro-k">节点 4 · 双径 / 地波结果</div>
              {mode === 'mw_groundwave' ? (
                <>
                  <div className="ro-v num" style={{ color: gw.inValidRange ? 'var(--c-beam)' : 'var(--c-approx)' }}>
                    {gw.eMvPerM.toFixed(3)} mV/m (A={gw.A.toFixed(3)})
                  </div>
                  <div style={{ fontSize: 11, color: 'var(--c-ink3)' }}>
                    适用上限 {gw.validMaxKm.toFixed(1)} km
                  </div>
                </>
              ) : (
                <>
                  <div className="ro-v num">
                    d_bp = {twoRay.breakpointM.toFixed(0)} m · 附加 {twoRay.excessLossDb >= 0 ? '+' : ''}{twoRay.excessLossDb.toFixed(1)} dB
                  </div>
                  <div style={{ fontSize: 11, color: 'var(--c-ink3)' }}>L_fs = {twoRay.fsplDb.toFixed(1)} dB</div>
                </>
              )}
            </div>

            <div className="ro" style={{ borderColor: 'var(--c-beam)' }}>
              <div className="ro-k">节点 5 · 链路预算「地面/遮挡」项</div>
              <div className="ro-v num" style={{ color: budgetDeltaDb < -1 ? 'var(--c-warn)' : 'var(--c-ok)' }}>
                {budgetDeltaDb >= 0 ? '+' : ''}{budgetDeltaDb.toFixed(2)} dB
              </div>
              <div style={{ fontSize: 11, color: 'var(--c-ink3)' }}>点击右上角「写入链路预算」点亮瀑布图</div>
            </div>

            <div className="ro">
              <div className="ro-k">节点 6 · 路径勘察报告</div>
              <div style={{ display: 'flex', gap: 6, marginTop: 4 }}>
                <button type="button" className="ibtn sm" onClick={handleCopyReport}>
                  {copied ? <ClipboardCheck size={12} /> : <Copy size={12} />}
                  {copied ? '已复制 MD' : '复制报告'}
                </button>
                <button type="button" className="ibtn sm" onClick={handleDownloadReport}>
                  <Download size={12} />
                  下载 .md
                </button>
              </div>
            </div>
          </div>

          {mode === 'microwave_relay' && (
            <TerrainProfile evalData={prof} dKm={dKm} h1M={h1} h2M={h2} heightPx={235} onDragH1={setH1} onDragH2={setH2} />
          )}
        </div>
      </div>

      {/* Auto-Graded Engineering Challenges C1–C4 */}
      <div className="sb">
        <div className="sb-h">
          <div className="sb-h-l">
            <span className="sb-tag">C1–C4 · 自动判分工程挑战</span>
            <span className="sb-title">参数化传播工程计算练习（实时自动核验）</span>
          </div>
          <div className="sb-h-r">
            <span className="num" style={{ fontSize: 12, color: 'var(--c-ink2)' }}>
              已通过 {Object.values(challengeScores).filter((v) => v >= 75).length} / 4
            </span>
          </div>
        </div>

        <div className="sb-b" style={{ padding: 14, display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(360px, 1fr))', gap: 14 }}>
          {/* C1 */}
          <div style={{ padding: 14, borderRadius: 8, border: '1px solid var(--c-rule)', background: 'var(--c-panel)', display: 'flex', flexDirection: 'column', gap: 8 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <strong style={{ fontSize: 13.5 }}>C1 · 省钢材的非对称塔高优化（6 GHz · 40 km）</strong>
              {(challengeScores.C1 ?? 0) >= 75 && <CheckCircle2 size={16} style={{ color: 'var(--c-ok)' }} />}
            </div>
            <p style={{ margin: 0, fontSize: 12.5, lineHeight: '20px', color: 'var(--c-ink2)' }}>
              路径距左端 12 km 处有一座 35 m 山脊。请调出满足 <strong>k_e=4/3 余隙 ≥ 0.6 r₁</strong> 且 <strong>k_e=2/3 余隙 ≥ 0</strong> 的最小总塔高 h₁ + h₂：
            </p>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
              <label style={{ fontSize: 12 }}>
                左塔 h₁（近山）: <strong className="num">{c1H1} m</strong>
                <input type="range" min={10} max={110} step={0.5} value={c1H1} onChange={(e) => setC1H1(Number(e.target.value))} style={{ width: '100%' }} />
              </label>
              <label style={{ fontSize: 12 }}>
                右塔 h₂（远山）: <strong className="num">{c1H2} m</strong>
                <input type="range" min={10} max={110} step={0.5} value={c1H2} onChange={(e) => setC1H2(Number(e.target.value))} style={{ width: '100%' }} />
              </label>
            </div>
            <div className="num" style={{ fontSize: 11.5, color: 'var(--c-ink2)' }}>
              当前和：{(c1H1 + c1H2).toFixed(1)} m · 4/3 余隙 {c1Eval43.worst.ratio.toFixed(2)} r₁ · 2/3 余隙 {c1Eval23.worst.hcM.toFixed(1)} m
            </div>
            <div style={{ display: 'flex', gap: 8 }}>
              <button type="button" className="ibtn sm on" onClick={checkC1}>提交验算 C1</button>
              <button type="button" className="ibtn sm ghost" onClick={() => { setC1H1(c1Opt.h1M); setC1H2(c1Opt.h2M); }}>填入参考最优</button>
            </div>
            {c1Msg && <div style={{ fontSize: 12, color: 'var(--c-ink2)', background: 'var(--c-sunk)', padding: '7px 9px', borderRadius: 6 }}>{c1Msg}</div>}
          </div>

          {/* C2 */}
          <div style={{ padding: 14, borderRadius: 8, border: '1px solid var(--c-rule)', background: 'var(--c-panel)', display: 'flex', flexDirection: 'column', gap: 8 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <strong style={{ fontSize: 13.5 }}>C2 · 双径远区多损多少 dB？（900 MHz · 5 km）</strong>
              {(challengeScores.C2 ?? 0) >= 75 && <CheckCircle2 size={16} style={{ color: 'var(--c-ok)' }} />}
            </div>
            <p style={{ margin: 0, fontSize: 12.5, lineHeight: '20px', color: 'var(--c-ink2)' }}>
              h_t = 30 m、h_r = 1.5 m、900 MHz、理想掠射平地。在 d = 5 km 处，双径路径损耗比自由空间多出大约多少 dB？（输入正数）
            </p>
            <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
              <input
                type="number"
                step="0.1"
                placeholder="例如 19.3"
                value={c2Ans}
                onChange={(e) => setC2Ans(e.target.value)}
                style={{ width: 120, padding: '5px 8px', borderRadius: 6, border: '1px solid var(--c-rule2)', background: 'var(--c-paper)', fontSize: 13 }}
              />
              <span style={{ fontSize: 12 }}>dB</span>
              <button
                type="button"
                className="ibtn sm on"
                onClick={() => {
                  const v = Number(c2Ans);
                  if (Number.isFinite(v) && Math.abs(v - c2Ref.excessLossDb) <= 1.2) {
                    setC2Res(`正确！理论计算精确值为 +${c2Ref.excessLossDb.toFixed(2)} dB（L_fs=${c2Ref.fsplDb.toFixed(1)} dB，L_2ray=${c2Ref.pathLossDb.toFixed(1)} dB）。`);
                    onChallengeScore?.('C2', 100);
                  } else {
                    setC2Res(`提示：d_bp = 540 m，5 km 远在 d⁴ 远区，L_d4 = 40 log₁₀(5000) − 20 log₁₀(45) = 114.9 dB，L_fs = 105.5 dB？不对，105.5 是 1 km！算一下 5 km 的 L_fs 和 L_d4 之差（约 19.3 dB）。`);
                  }
                }}
              >
                验算 C2
              </button>
            </div>
            {c2Res && <div style={{ fontSize: 12, color: 'var(--c-ink2)', background: 'var(--c-sunk)', padding: '7px 9px', borderRadius: 6 }}>{c2Res}</div>}
          </div>

          {/* C3 */}
          <div style={{ padding: 14, borderRadius: 8, border: '1px solid var(--c-rule)', background: 'var(--c-panel)', display: 'flex', flexDirection: 'column', gap: 8 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <strong style={{ fontSize: 13.5 }}>C3 · 山后覆盖选频（450 MHz vs 3.5 GHz）</strong>
              {(challengeScores.C3 ?? 0) >= 75 && <CheckCircle2 size={16} style={{ color: 'var(--c-ok)' }} />}
            </div>
            <p style={{ margin: 0, fontSize: 12.5, lineHeight: '20px', color: 'var(--c-ink2)' }}>
              d₁ = d₂ = 5 km，山脊高出视线 h = 30 m。两个频段的单刃形绕射损耗大约各是多少？哪个更适合山区绕射覆盖？
            </p>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 5 }}>
              {[
                { id: 'A', label: 'A. 450 MHz 约 14.1 dB，3.5 GHz 约 22.2 dB → 选 450 MHz' },
                { id: 'B', label: 'B. 450 MHz 约 22.2 dB，3.5 GHz 约 14.1 dB → 选 3.5 GHz' },
                { id: 'C', label: 'C. 两者都被山完全挡死，信号归零' },
              ].map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  className={`ibtn sm${c3Ans === opt.id ? ' on' : ''}`}
                  style={{ justifyContent: 'flex-start', height: 'auto', padding: '6px 10px', textAlign: 'left' }}
                  onClick={() => {
                    setC3Ans(opt.id);
                    if (opt.id === 'A') {
                      setC3Res(`正确！理论计算结果：450 MHz 为 ${c3Low.toFixed(2)} dB，3.5 GHz 为 ${c3High.toFixed(2)} dB（差 ${(c3High - c3Low).toFixed(1)} dB）。`);
                      onChallengeScore?.('C3', 100);
                    } else {
                      setC3Res('再想想：频率越低波长越长，绕射参数 ν 越小，绕射损耗更小！');
                    }
                  }}
                >
                  {opt.label}
                </button>
              ))}
            </div>
            {c3Res && <div style={{ fontSize: 12, color: 'var(--c-ink2)', background: 'var(--c-sunk)', padding: '7px 9px', borderRadius: 6 }}>{c3Res}</div>}
          </div>

          {/* C4 */}
          <div style={{ padding: 14, borderRadius: 8, border: '1px solid var(--c-rule)', background: 'var(--c-panel)', display: 'flex', flexDirection: 'column', gap: 8 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <strong style={{ fontSize: 13.5 }}>C4 · 1 MHz 中波电台模型适用边界判定</strong>
              {(challengeScores.C4 ?? 0) >= 75 && <CheckCircle2 size={16} style={{ color: 'var(--c-ok)' }} />}
            </div>
            <p style={{ margin: 0, fontSize: 12.5, lineHeight: '20px', color: 'var(--c-ink2)' }}>
              某 1 MHz 海岛中波电台需规划 150 km 处海上场强，能否直接采用平地诺顿公式外推？
            </p>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 5 }}>
              {[
                { id: 'A', label: 'A. 可以，因为海水电导率高，p 很小' },
                { id: 'B', label: `B. 不可以，150 km 已超过 1 MHz 平地适用上限 ${c4ValidMax.toFixed(0)} km，需 ITU-R P.368 球面绕射曲线` },
                { id: 'C', label: 'C. 只要改成水平极化就能用平地公式' },
              ].map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  className={`ibtn sm${c4Ans === opt.id ? ' on' : ''}`}
                  style={{ justifyContent: 'flex-start', height: 'auto', padding: '6px 10px', textAlign: 'left' }}
                  onClick={() => {
                    setC4Ans(opt.id);
                    if (opt.id === 'B') {
                      setC4Res(`正确！1 MHz 平地诺顿模型上限为 80 / ∛1 = 80 km，150 km 必须引入球面地球绕射修正（ITU-R P.368）。`);
                      onChallengeScore?.('C4', 100);
                    } else {
                      setC4Res('注意铁律 4：平地模型忽略了地球曲率，超过 80 / ∛f_MHz km 后必须改用球面绕射模型。');
                    }
                  }}
                >
                  {opt.label}
                </button>
              ))}
            </div>
            {c4Res && <div style={{ fontSize: 12, color: 'var(--c-ink2)', background: 'var(--c-sunk)', padding: '7px 9px', borderRadius: 6 }}>{c4Res}</div>}
          </div>
        </div>
      </div>
    </div>
      </MathProse>
  );
}
