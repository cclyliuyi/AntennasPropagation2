import { useMemo, useState } from 'react';
import { CheckCircle2, ClipboardCheck, Copy, Download, Layers } from 'lucide-react';
import { evaluateMechanisms } from '../../kernel/propGround/mechanisms.ts';
import { losDistanceKm } from '../../kernel/propGround/horizon.ts';
import {
  evaluateProfile,
  solveOptimalAsymmetricTowers,
  type TerrainPresetId,
} from '../../kernel/propGround/profile.ts';
import { evaluateTwoRay } from '../../kernel/propGround/tworay.ts';
import { validGroundWaveRangeKm } from '../../kernel/propGround/groundwave.ts';
import { GROUND_PRESETS, type GroundPresetId } from '../../kernel/propGround/groundrefl.ts';
import { knifeEdgeLossDb, nuFromFreqKm } from '../../kernel/propGround/knifeedge.ts';
import { propFsplDb } from '../../kernel/propGround/fspl.ts';
import { TerrainProfile } from './TerrainProfile.tsx';
import type { GroundBudgetSlot } from './LinkBudgetWaterfall.tsx';
import { MathProse } from '../RichText.tsx';
import { WorkshopVisualShowcase } from '../WorkshopVisualShowcase.tsx';
import { DesignActions, useDesignBook, useRouteDesign } from '../../chapters/ch09/SharedDesign.tsx';
import {
  exercises,
  fieldOf,
  inspectStreet,
  modelNames,
  profileOf,
  reception,
  relayBudget,
  roadBudget,
  terrainNames,
  testRoute,
  valleyTrial,
} from '../../chapters/ch09/design.ts';
import { observe, signed } from '../../chapters/ch09/road.ts';

function Adjust({
  label,
  unit,
  min,
  max,
  step,
  value,
  change,
  decimals = 1,
}: {
  label: string;
  unit: string;
  min: number;
  max: number;
  step: number;
  value: number;
  change: (n: number) => void;
  decimals?: number;
}) {
  return (
    <label>
      {label}
      <output>
        {Number(value.toFixed(decimals))} {unit}
      </output>
      <input
        type="range"
        aria-label={label}
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => change(Number(e.target.value))}
      />
    </label>
  );
}

interface Ch09WorkshopProps {
  onWriteBudget: (slot: GroundBudgetSlot) => void;
  onChallengeScore?: (challengeId: string, score: number) => void;
  challengeScores?: Record<string, number>;
}

export function Ch09Workshop({ onWriteBudget, onChallengeScore, challengeScores = {} }: Ch09WorkshopProps) {
  const { book, update } = useDesignBook();
  const { route } = book;
  const w1 = useRouteDesign('W1'),
    w2 = useRouteDesign('W2'),
    w3 = useRouteDesign('W3');
  const relay = w1.draft,
    road = w2.draft,
    am = w3.draft;
  const microwave = route === 'W1',
    mobile = route === 'W2';
  const name = microwave ? '微波接力' : mobile ? '近地双径' : '中波广播';
  const preset = microwave ? '6 GHz · 12 km 山脊' : mobile ? '900 MHz · 10 km 郊区' : '1 MHz · 50 km 广播';
  const dKm = microwave ? relay.dKm : mobile ? road.dM / 1000 : am.dKm;
  const freqMhz = microwave ? relay.freqGhz * 1000 : mobile ? road.freqMhz : am.freqMhz;
  const h1 = microwave ? relay.h1 : mobile ? road.ht : 30,
    h2 = microwave ? relay.h2 : mobile ? road.hr : 2;
  const freqHz = freqMhz * 1e6;
  const surface = mobile ? road : am;
  const groundId = surface.groundId;
  const ep = mobile ? (road.epsR ?? GROUND_PRESETS[groundId].epsR) : GROUND_PRESETS[groundId].epsR;
  const sigma = mobile ? (road.sigma ?? GROUND_PRESETS[groundId].sigma) : GROUND_PRESETS[groundId].sigma;
  const groundName =
    mobile && (road.epsR !== undefined || road.sigma !== undefined)
      ? '自定义介质'
      : GROUND_PRESETS[groundId].label;
  const fLabel = freqMhz >= 1000 ? (freqMhz / 1000).toFixed(2) + ' GHz' : freqMhz.toFixed(3) + ' MHz';
  const dLabel = mobile ? road.dM.toFixed(2) + ' m' : Number(dKm.toFixed(2)) + ' km';
  const heights = Number(h1.toFixed(2)) + ' / ' + Number(h2.toFixed(3)) + ' m';
  const [copied, setCopied] = useState(false);
  const [copyFallback, fallback] = useState(false);
  const [justWritten, setJustWritten] = useState(false);
  const prof = useMemo(() => profileOf(relay), [relay]);
  const adverse = useMemo(() => profileOf({ ...relay, ke: 2 / 3, criterionFrac: 0 }), [relay]);
  const standard = useMemo(
    () => (relay.ke === 4 / 3 ? prof : profileOf({ ...relay, ke: 4 / 3 })),
    [relay, prof],
  );
  const los43 = losDistanceKm(h1, h2, 4 / 3),
    los23 = losDistanceKm(h1, h2, 2 / 3);
  const mech = evaluateMechanisms({
    freqHz,
    dKm,
    ground: !microwave && groundId === 'sea' ? 'sea' : 'land',
    htM: h1,
    hrM: h2,
  });
  const { ray, lossDb, deltaDb, angle } = observe(road);
  const { field, valid, margin: fieldMargin, requiredKw } = fieldOf(am);
  const budget = microwave ? relayBudget : roadBudget(road);
  const total = microwave ? prof.totalLossDb : lossDb;
  const { power, margin } = reception(budget, total);
  const correction = microwave ? -prof.diffLossDb : mobile ? deltaDb : field.ADb;
  const fsplDb = microwave ? prof.fsplDb : mobile ? ray.fsplDb : propFsplDb(freqHz, dKm * 1000);
  const post = testRoute(road);
  const [dense, setDense] = useState(false);
  const inspection = useMemo(() => (mobile && dense ? inspectStreet(road) : null), [mobile, dense, road]);
  const compared =
    w2.saved && w2.saved.dM === road.dM && Boolean(w2.saved.suburban) === Boolean(road.suburban)
      ? testRoute(w2.saved)
      : undefined;
  const showComparison = compared?.some((p, i) => Math.abs(p.margin - post[i].margin) > 0.005);
  const span = Math.max(
    20,
    ...post.map((p) => Math.ceil(Math.abs(p.margin))),
    ...(compared ?? []).map((p) => Math.ceil(Math.abs(p.margin))),
  );
  const worst = post.reduce((a, b) => (a.margin < b.margin ? a : b));
  const canWrite = route !== 'W3' || valid;
  const outside = post.some((p) => p.dM > los43 * 1000);
  const qualified = microwave
    ? prof.passCriterion && standard.passCriterion && adverse.worst.hcM >= 0 && margin >= 0
    : mobile
      ? post.length === 3 && worst.margin >= 0 && road.reflection && !outside
      : valid && fieldMargin >= 0;
  const verdict = microwave
    ? !prof.passCriterion && standard.passCriterion
        ? '标准大气下净空足够。当前剖面另选了折射条件，按同一净空比例复核仍未通过。'
        : !standard.passCriterion
      ? '先补足菲涅耳净空。试着只加高靠近最差点的一座塔。'
      : adverse.worst.hcM < 0
        ? '标准条件下能通，换到 2/3 地球半径后视线被挡住了。还得留出地球凸起的空间。'
        : margin < 0
          ? '净空满足了要求，接收功率仍然不足。试着缩短跨度。'
          : '三项校核都通过了。再省半米塔材，哪一处会最先不满足要求？'
    : mobile
      ? !road.reflection
        ? '目前只算直达波。打开反射，才能验收有反射地面的三个位置。'
        : outside
          ? '有测点已超出 4/3 等效地球视距，平坦双径不足以支持结论。'
          : post.length < 3
            ? '选点靠近扫描边界，请向内移动，留出三个相邻测点。'
            : worst.margin < 0
              ? '不足的测点在 ' + worst.dM.toFixed(2) + ' m 附近。锁住发射功率，试着改变接收高度。'
              : '三个测点都满足门限。再检查两点之间，有没有漏掉的深谷？'
      : am.pol !== 'v'
        ? '诺顿场强计算以垂直极化为前提。请先切回垂直极化。'
        : !valid
          ? '距离已越过平地模型上限。即使外推值高于门限，仍须用球面模型复核。'
          : requiredKw > 100
            ? '所需功率超出可调范围。试着降低频率或缩短距离。'
            : fieldMargin < 0
              ? '预计场强未达到门限。比较加大发射功率和改变工作频率的效果。'
              : '场强达标。若沿海路径改为干地，同样功率还够吗？';
  const status = mobile && qualified ? '三点通过' : qualified ? '满足本次条件' : '尚不能通过';
  const modelName = microwave
    ? modelNames[relay.diffractionModel]
    : mobile
      ? road.reflection
        ? road.sphericalCorrection
          ? '球面修正双径'
          : '平地双径'
        : '仅直达'
      : '诺顿平地表面波';
  const brief = fLabel + ' · ' + dLabel + ' · ' + (route === 'W3' ? am.pKw.toFixed(1) + ' kW' : heights);
  const writeBudget = () => {
    if (!canWrite) return;
    onWriteBudget({
      deltaDb: correction,
      label: microwave
        ? '综合设计 · 地形绕射'
        : mobile
          ? '综合设计 · 相对水平距自由空间的修正'
          : '综合设计 · 相对理想地场强的修正',
      modelName,
      sourceSandbox: 'W',
      sourceAnchor: '#ch09-w',
      snapshotSummary: brief,
      snapshotParams: { route, draft: book.draft[route] },
      fsplDb,
      linkTitle: name + ' · ' + dLabel,
    });
    setJustWritten(true);
    setTimeout(() => setJustWritten(false), 1800);
  };
  const report = [
    '# 第九章路径勘察报告 · ' + route + ' ' + name,
    '',
    brief + ' · ' + modelName,
    '',
    ...(microwave
      ? [
          '地形为' +
            terrainNames[relay.preset] +
            '，等效地球半径系数为 ' +
            relay.ke.toFixed(3) +
            '，净空判据为 ' +
            relay.criterionFrac +
            ' r₁。',
          ...(relay.preset === 'custom'
            ? [
                '控制点（路径占比，高度 m） ' +
                  relay.customPts.map((p) => '(' + p.xFrac + ', ' + p.hM + ')').join(' '),
              ]
            : []),
          '第一菲涅耳区中点半径 ' +
            prof.mid.r1M.toFixed(2) +
            ' m，中点凸起 ' +
            prof.mid.bulgeM.toFixed(2) +
            ' m。',
          '最差点距左端 ' +
            prof.worst.xKm.toFixed(3) +
            ' km，余隙 ' +
            prof.worst.hcM.toFixed(2) +
            ' m，约 ' +
            prof.worst.ratio.toFixed(3) +
            ' r₁。ν = ' +
            prof.nu.toFixed(3) +
            '，J = ' +
            prof.diffLossDb.toFixed(2) +
            ' dB。',
          '标准 4/3 最差净空 ' +
            standard.worst.ratio.toFixed(3) +
            ' r₁，2/3 最差点余隙 ' +
            adverse.worst.hcM.toFixed(2) +
            ' m。',
        ]
      : [
          groundName +
            '，εᵣ = ' +
            ep +
            '，σ = ' +
            sigma +
            ' S/m，' +
            (surface.pol === 'v' ? '垂直' : '水平') +
            '极化。',
          ...(mobile
            ? [
                '粗糙度 ' +
                  road.sigmaHM.toFixed(3) +
                  ' m。' +
                  (road.reflection
                    ? '两径到达相差 ' +
                      angle.toFixed(2) +
                      '°，理想掠射参考断点 ' +
                      ray.breakpointM.toFixed(2) +
                      ' m。'
                    : '按直达斜距计算。'),
                ...(inspection ? [inspection.summary] : []),
                ...post.map(
                  (p) =>
                    p.dM.toFixed(2) +
                    ' m 处接收功率 ' +
                    p.power.toFixed(2) +
                    ' dBm，余量 ' +
                    signed(p.margin, 2) +
                    ' dB。',
                ),
              ]
            : [
                '门限 ' + am.thresholdMv + ' mV/m，平地模型上限 ' + field.validMaxKm.toFixed(2) + ' km。',
                valid
                  ? 'p = ' +
                    field.p.toFixed(3) +
                    '，A = ' +
                    field.A.toFixed(4) +
                    '，理想地场强 ' +
                    field.e0MvPerM.toFixed(3) +
                    ' mV/m，接收场强 ' +
                    field.eMvPerM.toFixed(3) +
                    ' mV/m，余量 ' +
                    signed(fieldMargin, 2) +
                    ' dB。'
                  : '超出适用条件，暂不作定量验收。',
              ]),
        ]),
    ...(route !== 'W3'
      ? [
          '4/3 视距 ' +
            los43.toFixed(2) +
            ' km，2/3 视距 ' +
            los23.toFixed(2) +
            ' km。按频率与距离粗判为' +
            mech.dominantLabel +
            '。',
          '自由空间损耗 ' + fsplDb.toFixed(2) + ' dB，总损耗 ' + total.toFixed(2) + ' dB。',
          '发射功率 ' +
            budget.ptDbm +
            ' dBm，收发增益各 ' +
            budget.gtDbi +
            ' dBi，接收功率 ' +
            power.toFixed(2) +
            ' dBm，门限 ' +
            budget.threshold +
            ' dBm，余量 ' +
            signed(margin, 2) +
            ' dB。',
        ]
      : []),
    canWrite
      ? '地面修正 ' +
        signed(correction, 2) +
        ' dB，相对' +
        (route === 'W3' ? '理想地场强' : '水平距离的自由空间基准') +
        '，只计一次。'
      : '本次暂停写入预算。',
    '',
    status + '。' + verdict,
  ].join('\n\n');
  const handleCopyReport = async () => {
    try {
      await navigator.clipboard.writeText(report);
      setCopied(true);
      fallback(false);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      fallback(true);
    }
  };
  const handleDownloadReport = () => {
    const blob = new Blob([report], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'ch09-' + route + '-link-path-survey-report.md';
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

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
        `挑战 C1 满分通过！双大气校核全过，总塔高 ${sum.toFixed(1)} m（接近非对称最优解 ${c1Opt.h1M} + ${c1Opt.h2M} = ${c1Opt.totalM} m，留意哪座塔离山脊更近）。`,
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
        <div className="sb" data-no-math="true">
          <div className="sb-h">
            <div className="sb-h-l">
              <span className="sb-tag">9.W · 综合设计</span>
              <span className="sb-title">同一份设计，换个条件还能用吗？</span>
            </div>
            <div className="sb-h-r">
              {(['W1', 'W2', 'W3'] as const).map((key, i) => (
                <button
                  type="button"
                  key={key}
                  className={'ibtn sm' + (route === key ? ' on' : '')}
                  aria-pressed={route === key}
                  onClick={() => update((prev) => ({ ...prev, route: key }))}
                >
                  {key} {['微波接力', '近地双径', '中波广播'][i]}
                </button>
              ))}
            </div>
          </div>
          <DesignActions route={route} workshop />
          <div className="ch9-route-bar">
            <b>
              沿用 {microwave ? 'S3 的地形与两座塔' : mobile ? 'S5 的路面与收发位置' : 'S7 的地面、极化与门限'}
            </b>
            <span>也可换成课本算例，保留已采用值。</span>
            <button
              type="button"
              className="ibtn sm"
              onClick={() =>
                update((prev) => ({ ...prev, draft: { ...prev.draft, [route]: exercises[route] } }))
              }
            >
              试算 {preset}
            </button>
            {microwave && <>
              <span>恢复 9.3 中点山包 · 6 GHz，40 km，标准剖面，比较三档等高塔</span>
              {([57, 67, 67.5] as const).map(height =>
                <button key={height} type="button" className="ibtn sm"
                  onClick={() => w1.replace(valleyTrial(height))}>双塔 {height} m</button>)}
            </>}
          </div>
          <div className="ch9-w-controls">
            {microwave ? (
              <>
                <Adjust
                  label="工作频率"
                  unit="GHz"
                  min={0.1}
                  max={30}
                  step={0.1}
                  value={relay.freqGhz}
                  change={(freqGhz) => w1.patch({ freqGhz })}
                />
                <Adjust
                  label="跨度"
                  unit="km"
                  min={2}
                  max={80}
                  step={1}
                  value={dKm}
                  change={(dKm) => w1.patch({ dKm })}
                />
                <Adjust
                  label="左塔高"
                  unit="m"
                  min={0}
                  max={150}
                  step={0.5}
                  value={h1}
                  change={(h1) => w1.patch({ h1 })}
                />
                <Adjust
                  label="右塔高"
                  unit="m"
                  min={0}
                  max={150}
                  step={0.5}
                  value={h2}
                  change={(h2) => w1.patch({ h2 })}
                />
                <label>
                  地形
                  <select
                    value={relay.preset}
                    onChange={(e) => w1.patch({ preset: e.target.value as TerrainPresetId })}
                  >
                    {Object.entries(terrainNames).map(([key, label]) => (
                      <option key={key} value={key}>
                        {label}
                      </option>
                    ))}
                  </select>
                </label>
                <label>
                  剖面使用的等效地球半径倍数
                  <select value={relay.ke} onChange={(e) => w1.patch({ ke: Number(e.target.value) })}>
                    <option value={4 / 3}>4/3</option>
                    <option value={1}>1</option>
                    <option value={2 / 3}>2/3</option>
                    {![4 / 3, 1, 2 / 3].includes(relay.ke) && (
                      <option value={relay.ke}>{relay.ke.toFixed(3)}</option>
                    )}
                  </select>
                </label>
              </>
            ) : mobile ? (
              <>
                <Adjust
                  label="工作频率"
                  unit="MHz"
                  min={100}
                  max={6000}
                  step={50}
                  value={freqMhz}
                  change={(freqMhz) => w2.patch({ freqMhz })}
                />
                {road.suburban ? (
                  <Adjust
                    label="水平距离"
                    unit="m"
                    min={10}
                    max={30000}
                    step={1}
                    decimals={2}
                    value={road.dM}
                    change={(dM) => w2.patch({ dM })}
                  />
                ) : (
                  <Adjust
                    label="水平距离"
                    unit="m"
                    min={10}
                    max={Math.max(100, road.dM)}
                    step={0.01}
                    decimals={2}
                    value={road.dM}
                    change={(dM) => w2.patch({ dM })}
                  />
                )}
                <Adjust
                  label="基站高"
                  unit="m"
                  min={2}
                  max={100}
                  step={0.5}
                  value={h1}
                  change={(ht) => w2.patch({ ht })}
                />
                <Adjust
                  label="接收高"
                  unit="m"
                  min={0.5}
                  max={20}
                  step={0.005}
                  decimals={3}
                  value={h2}
                  change={(hr) => w2.patch({ hr })}
                />
                <label>
                  验收条件
                  <select
                    value={road.suburban ? 'cell' : 'street'}
                    onChange={(e) => w2.patch({ suburban: e.target.value === 'cell' })}
                  >
                    <option value="street">街道 · 20 dBm / −65 dBm</option>
                    <option value="cell">郊区 · 33 dBm / −98 dBm</option>
                  </select>
                </label>
                <div className="ch9-buttons">
                  {(['h', 'v'] as const).map(pol => <button key={pol} type="button"
                    className={`ibtn sm${road.pol === pol ? ' on' : ''}`} aria-pressed={road.pol === pol}
                    onClick={() => w2.patch({pol})}>
                    {pol === 'h' ? '水平极化' : '垂直极化'}
                  </button>)}
                  <button type="button" className="ibtn sm" onClick={() => w2.patch({ hr: 1.5 })}>
                    回到 1.50 m
                  </button>
                  <button
                    type="button"
                    className="ibtn sm"
                    onClick={() => w2.patch({ reflection: !road.reflection })}
                  >
                    {road.reflection ? '关闭' : '打开'}反射
                  </button>
                  {!road.suburban && road.dM !== 33.5 && (
                    <button type="button" className="ibtn sm" onClick={() => w2.patch({ dM: 33.5 })}>
                      对准 A、B、C
                    </button>
                  )}
                  {[-0.1, 0.1].map((step) => (
                    <button
                      type="button"
                      key={step}
                      className="ibtn sm"
                      disabled={h2 + step < 0.5 || h2 + step > 20}
                      onClick={() => w2.patch({ hr: Number((h2 + step).toFixed(3)) })}
                    >
                      {step > 0 ? '抬高' : '降低'} 10 cm
                    </button>
                  ))}
                </div>
              </>
            ) : (
              <>
                <Adjust
                  label="工作频率"
                  unit="MHz"
                  min={0.1}
                  max={30}
                  step={0.01}
                  decimals={3}
                  value={freqMhz}
                  change={(freqMhz) => w3.patch({ freqMhz })}
                />
                <Adjust
                  label="观测距离"
                  unit="km"
                  min={1}
                  max={800}
                  step={0.1}
                  value={dKm}
                  change={(dKm) => w3.patch({ dKm })}
                />
                <Adjust
                  label="发射功率"
                  unit="kW"
                  min={0.1}
                  max={100}
                  step={0.1}
                  value={am.pKw}
                  change={(pKw) => w3.patch({ pKw })}
                />
                <Adjust
                  label="场强门限"
                  unit="mV/m"
                  min={0.1}
                  max={5}
                  step={0.1}
                  value={am.thresholdMv}
                  change={(thresholdMv) => w3.patch({ thresholdMv })}
                />
              </>
            )}
            {!microwave && (
              <>
                <label>
                  地面
                  <select
                    value={groundName === '自定义介质' ? 'custom' : groundId}
                    onChange={(e) => {
                      const val = e.target.value as GroundPresetId;
                      if (mobile) w2.patch({ groundId: val, epsR: undefined, sigma: undefined });
                      else w3.patch({ groundId: val });
                    }}
                  >
                    {groundName === '自定义介质' && <option value="custom">自定义介质</option>}
                    {Object.values(GROUND_PRESETS)
                      .filter((g) => mobile || !g.idealGrazing)
                      .map((g) => (
                        <option key={g.id} value={g.id}>
                          {g.label}
                        </option>
                      ))}
                  </select>
                </label>
                <label>
                  极化
                  <select
                    value={surface.pol}
                    onChange={(e) => {
                      const pol = e.target.value as 'h' | 'v';
                      if (mobile) w2.patch({ pol });
                      else w3.patch({ pol });
                    }}
                  >
                    <option value="v">垂直极化 V</option>
                    <option value="h">水平极化 H</option>
                  </select>
                </label>
              </>
            )}
          </div>

          <div className="sb-b" style={{ padding: 14 }}>
            <div className="ch9-verdict">
              <strong data-fail={!qualified}>{status}</strong>　{verdict}
              {microwave ? (
                <>
                  <div className="ch9-margins">
                    <div data-fail={!standard.passCriterion}>
                      <span>标准 4/3 · 要求 ≥ {relay.criterionFrac} r₁</span>
                      <b>{standard.worst.ratio.toFixed(3)} r₁</b>最差点在 {standard.worst.xKm.toFixed(2)} km
                    </div>
                    <div data-fail={adverse.worst.hcM < 0}>
                      <span>改为 2/3 · 要求通视</span>
                      <b>{adverse.worst.hcM.toFixed(2)} m</b>最差点在 {adverse.worst.xKm.toFixed(2)} km
                    </div>
                    <div data-fail={margin < 0 || !prof.passCriterion}>
                      <span>当前剖面 · 净空 ≥ {relay.criterionFrac} r₁，余量 ≥ 0</span>
                      <b>{signed(margin, 2)} dB</b>总塔高 {(h1 + h2).toFixed(1)} m
                    </div>
                  </div>
                  <small>
                    当前剖面取 {relay.ke.toFixed(3)} 倍地球半径，按 {modelName} 计算。最差净空比{' '}
                    {prof.worst.ratio.toFixed(3)} r₁，ν = {prof.nu.toFixed(2)}，J = {prof.diffLossDb.toFixed(2)}{' '}
                    dB。 拖动任一塔顶，两塔独立调整。
                    {relay.preset === 'custom' ? '橙点可以改变自定义地形。' : ''}
                  </small>
                  <TerrainProfile
                    evalData={prof}
                    dKm={dKm}
                    h1M={h1}
                    h2M={h2}
                    heightPx={260}
                    criterionFrac={relay.criterionFrac}
                    onDragH1={(h1) => w1.patch({ h1 })}
                    onDragH2={(h2) => w1.patch({ h2 })}
                    customPoints={relay.preset === 'custom' ? relay.customPts : undefined}
                    onDragPoint={(idx, hM) =>
                      w1.patch({ customPts: relay.customPts.map((pt, i) => (i === idx ? { ...pt, hM } : pt)) })
                    }
                  />
                </>
              ) : mobile ? (
                <>
                  <div className="ch9-margins">
                    {post.map((p, i) => (
                      <div data-fail={p.margin < 0} key={p.dM}>
                        <span>
                          {road.dM === 33.5 && !road.suburban ? 'ABC'[i] + ' · ' : ''}
                          {p.dM.toFixed(2)} m · {p.dM === road.dM ? '当前点' : '相邻点'}
                        </span>
                        <b>{signed(p.power, 2)} dBm</b>
                        <span className="ch9-scale" aria-hidden="true">
                          <i
                            style={{
                              left: 50 + (50 * Math.min(0, p.margin)) / span + '%',
                              width: Math.abs((50 * p.margin) / span) + '%',
                            }}
                          />
                          {showComparison && compared && (
                            <em style={{ left: 50 + (50 * compared[i].margin) / span + '%' }} />
                          )}
                        </span>
                        余量 {signed(p.margin, 2)} dB
                        {showComparison && compared && <span>已采用 {signed(compared[i].margin, 2)} dB</span>}
                      </div>
                    ))}
                  </div>
                  <small>
                    中线为门限，向右为富余，向左为不足。{showComparison ? '细线标出已采用方案。' : ''}
                    {modelName}，每隔 {road.suburban ? '100' : '1.5'} m 取样。
                    {road.reflection
                      ? '当前点两径相差 ' +
                        angle.toFixed(1) +
                        '°。理想掠射参考断点 ' +
                        ray.breakpointM.toFixed(1) +
                        ' m，交越距离 ' +
                        ray.crossoverM.toFixed(1) +
                        ' m。'
                      : ''}
                    {groundName}，表面起伏均方根 {road.sigmaHM.toFixed(3)} m。
                  </small>
                  {!road.suburban && post.length === 3 && !outside && (
                    <div className="ch9-checkline">
                      <button
                        className="ibtn sm"
                        type="button"
                        aria-expanded={dense}
                        onClick={() => setDense(!dense)}
                      >
                        {dense ? '收起加密测量' : '每 1 cm 复查这三米'}
                      </button>
                      {inspection && <StreetCheck result={inspection} reflected={road.reflection} />}
                    </div>
                  )}
                </>
              ) : (
                <>
                  <div className="ch9-margins">
                    <div data-fail={!valid}>
                      <span>平地适用上限</span>
                      <b>{field.validMaxKm.toFixed(1)} km</b>当前 {dLabel}
                    </div>
                    {valid && (
                      <>
                        <div data-fail={fieldMargin < 0}>
                          <span>接收场强</span>
                          <b>{field.eMvPerM.toFixed(3)} mV/m</b>余量 {signed(fieldMargin, 2)} dB
                        </div>
                        <div data-fail={requiredKw > 100}>
                          <span>达标所需功率</span>
                          <b>{requiredKw.toPrecision(3)} kW</b>
                          <button
                            type="button"
                            className="ibtn sm"
                            disabled={requiredKw > 100}
                            onClick={() => w3.patch({ pKw: Math.max(0.1, Math.ceil(requiredKw * 10) / 10) })}
                          >
                            向上取整至 0.1 kW 试算
                          </button>
                        </div>
                      </>
                    )}
                  </div>
                  <small>
                    仅在垂直极化和模型适用距离内，用 20 log₁₀(场强 / 门限) 判断余量。
                    {valid
                      ? '以理想地场强 ' +
                        field.e0MvPerM.toFixed(3) +
                        ' mV/m 为基准，乘以 A = ' +
                        field.A.toFixed(4) +
                        '。'
                      : ''}
                  </small>
                </>
              )}
            </div>

            <div className="ch9-route-bar">
              <span>
                {route === 'W3' ? '相对理想地场强的衰减修正' : '相对水平距自由空间的功率修正'}　
                <b>{canWrite ? signed(correction, 2) + ' dB' : '暂不可用'}</b>
              </span>
              <button type="button" disabled={!canWrite} className="ibtn sm" onClick={writeBudget}>
                <Layers size={14} />
                {justWritten ? '已写入瀑布图 ✓' : '写入链路预算'}
              </button>
              <button type="button" className="ibtn sm" onClick={handleCopyReport}>
                {copied ? <ClipboardCheck size={13} /> : <Copy size={13} />}
                {copied ? '已复制' : '复制报告'}
              </button>
              <button type="button" className="ibtn sm" onClick={handleDownloadReport}>
                <Download size={13} />
                下载 .md
              </button>
              {copyFallback && (
                <textarea
                  readOnly
                  onFocus={(e) => e.target.select()}
                  aria-label="选择报告内容复制"
                  value={report}
                  style={{ width: '100%', height: 140 }}
                />
              )}
              <small>
                写入当前点会替换原有地面项。
                {route !== 'W3'
                  ? '示例发射 ' +
                    budget.ptDbm +
                    ' dBm，收发增益各 ' +
                    budget.gtDbi +
                    ' dBi，接收门限 ' +
                    budget.threshold +
                    ' dBm。自由空间损耗 ' +
                    fsplDb.toFixed(2) +
                    ' dB，修正后接收功率 ' +
                    power.toFixed(2) +
                    ' dBm。'
                  : '此处按场强验收。'}
              </small>
            </div>
            <div>
              <div className="ch9-route-bar">
                按频率与距离粗判为{mech.dominantLabel}。{mech.typicalServices[0]}。
                {route !== 'W3' &&
                  '无线电视距取 4/3 时为 ' +
                    los43.toFixed(1) +
                    ' km，取 2/3 时为 ' +
                    los23.toFixed(1) +
                    ' km。'}
              </div>
              <small>图版展示原工程算例。你刚才改变的参数以实时报数为准。</small>
              <WorkshopVisualShowcase
                chapter={9}
                caseId={route}
                liveMetrics={[
                  { label: '频率', value: fLabel },
                  { label: '距离', value: dLabel },
                  route === 'W3'
                    ? { label: '发射功率', value: am.pKw.toFixed(1) + ' kW' }
                    : { label: '收发高度', value: heights },
                  { label: '地面修正', value: canWrite ? signed(correction, 2) + ' dB' : '不适用' },
                ]}
              />
            </div>
          </div>
        </div>

        {/* Auto-Graded Engineering Challenges C1–C4 */}
        <div className="sb">
          <div className="sb-h">
            <div className="sb-h-l">
              <span className="sb-tag">C1–C4 · 工程挑战</span>
              <span className="sb-title">换一组条件，检验你的判断</span>
            </div>
            <div className="sb-h-r">
              <span className="num" style={{ fontSize: 12, color: 'var(--c-ink2)' }}>
                已通过 {Object.values(challengeScores).filter((v) => v >= 75).length} / 4
              </span>
            </div>
          </div>

          <div
            className="sb-b"
            style={{
              padding: 14,
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(min(360px,100%), 1fr))',
              gap: 14,
            }}
          >
            {/* C1 */}
            <div
              style={{
                padding: 14,
                borderRadius: 8,
                border: '1px solid var(--c-rule)',
                background: 'var(--c-panel)',
                display: 'flex',
                flexDirection: 'column',
                gap: 8,
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <strong style={{ fontSize: 13.5 }}>C1 · 省钢材的非对称塔高优化（6 GHz · 40 km）</strong>
                {(challengeScores.C1 ?? 0) >= 75 && <CheckCircle2 size={16} style={{ color: 'var(--c-ok)' }} />}
              </div>
              <p style={{ margin: 0, fontSize: 12.5, lineHeight: '20px', color: 'var(--c-ink2)' }}>
                路径距左端 12 km 处有一座 35 m 山脊。请调出满足 <strong>k_e=4/3 余隙 ≥ 0.6 r₁</strong> 且{' '}
                <strong>k_e=2/3 余隙 ≥ 0</strong> 的最小总塔高 h₁ + h₂：
              </p>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
                <label style={{ fontSize: 12 }}>
                  左塔 h₁（近山）: <strong className="num">{c1H1} m</strong>
                  <input
                    type="range"
                    min={10}
                    max={110}
                    step={0.5}
                    value={c1H1}
                    onChange={(e) => {
                      setC1Msg(null);
                      setC1H1(Number(e.target.value));
                    }}
                    style={{ width: '100%' }}
                  />
                </label>
                <label style={{ fontSize: 12 }}>
                  右塔 h₂（远山）: <strong className="num">{c1H2} m</strong>
                  <input
                    type="range"
                    min={10}
                    max={110}
                    step={0.5}
                    value={c1H2}
                    onChange={(e) => {
                      setC1Msg(null);
                      setC1H2(Number(e.target.value));
                    }}
                    style={{ width: '100%' }}
                  />
                </label>
              </div>
              <div className="num" style={{ fontSize: 11.5, color: 'var(--c-ink2)' }}>
                当前和：{(c1H1 + c1H2).toFixed(1)} m · 4/3 余隙 {c1Eval43.worst.ratio.toFixed(2)} r₁ · 2/3 余隙{' '}
                {c1Eval23.worst.hcM.toFixed(1)} m
              </div>
              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                <button type="button" className="ibtn sm on" onClick={checkC1}>
                  提交验算 C1
                </button>
                <button
                  type="button"
                  className="ibtn sm ghost"
                  onClick={() => {
                    setC1Msg(null);
                    setC1H1(c1Opt.h1M);
                    setC1H2(c1Opt.h2M);
                  }}
                >
                  填入参考最优
                </button>
              </div>
              {c1Msg && (
                <div
                  style={{
                    fontSize: 12,
                    color: 'var(--c-ink2)',
                    background: 'var(--c-sunk)',
                    padding: '7px 9px',
                    borderRadius: 6,
                  }}
                >
                  {c1Msg}
                </div>
              )}
            </div>

            {/* C2 */}
            <div
              style={{
                padding: 14,
                borderRadius: 8,
                border: '1px solid var(--c-rule)',
                background: 'var(--c-panel)',
                display: 'flex',
                flexDirection: 'column',
                gap: 8,
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <strong style={{ fontSize: 13.5 }}>C2 · 双径远区多损多少 dB？（900 MHz · 5 km）</strong>
                {(challengeScores.C2 ?? 0) >= 75 && <CheckCircle2 size={16} style={{ color: 'var(--c-ok)' }} />}
              </div>
              <p style={{ margin: 0, fontSize: 12.5, lineHeight: '20px', color: 'var(--c-ink2)' }}>
                h_t = 30 m、h_r = 1.5 m、900 MHz、理想掠射平地。在 d = 5 km
                处，双径路径损耗比自由空间多出大约多少 dB？（输入正数）
              </p>
              <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
                <input
                  type="number"
                  step="0.1"
                  placeholder="保留一位小数"
                  value={c2Ans}
                  onChange={(e) => {
                    setC2Res(null);
                    setC2Ans(e.target.value);
                  }}
                  style={{
                    width: 120,
                    padding: '5px 8px',
                    borderRadius: 6,
                    border: '1px solid var(--c-rule2)',
                    background: 'var(--c-paper)',
                    fontSize: 13,
                  }}
                />
                <span style={{ fontSize: 12 }}>dB</span>
                <button
                  type="button"
                  className="ibtn sm on"
                  onClick={() => {
                    const v = Number(c2Ans);
                    if (Number.isFinite(v) && Math.abs(v - c2Ref.excessLossDb) <= 1.2) {
                      setC2Res(
                        `正确！理论计算精确值为 +${c2Ref.excessLossDb.toFixed(2)} dB（L_fs=${c2Ref.fsplDb.toFixed(1)} dB，L_2ray=${c2Ref.pathLossDb.toFixed(1)} dB）。`,
                      );
                      onChallengeScore?.('C2', 100);
                    } else {
                      setC2Res(
                        `先把距离换成 5000 m。远区公式给出约 ${c2Ref.d4LawDb.toFixed(1)} dB，请减去同一距离的自由空间损耗 ${c2Ref.fsplDb.toFixed(1)} dB。`,
                      );
                    }
                  }}
                >
                  验算 C2
                </button>
              </div>
              {c2Res && (
                <div
                  style={{
                    fontSize: 12,
                    color: 'var(--c-ink2)',
                    background: 'var(--c-sunk)',
                    padding: '7px 9px',
                    borderRadius: 6,
                  }}
                >
                  {c2Res}
                </div>
              )}
            </div>

            {/* C3 */}
            <div
              style={{
                padding: 14,
                borderRadius: 8,
                border: '1px solid var(--c-rule)',
                background: 'var(--c-panel)',
                display: 'flex',
                flexDirection: 'column',
                gap: 8,
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <strong style={{ fontSize: 13.5 }}>C3 · 山后覆盖选频（450 MHz vs 3.5 GHz）</strong>
                {(challengeScores.C3 ?? 0) >= 75 && <CheckCircle2 size={16} style={{ color: 'var(--c-ok)' }} />}
              </div>
              <p style={{ margin: 0, fontSize: 12.5, lineHeight: '20px', color: 'var(--c-ink2)' }}>
                d₁ = d₂ = 5 km，山脊高出视线 h = 30
                m。两个频段的单刃形绕射损耗大约各是多少？哪个更适合山区绕射覆盖？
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
                    style={{
                      justifyContent: 'flex-start',
                      height: 'auto',
                      padding: '6px 10px',
                      textAlign: 'left',
                    }}
                    onClick={() => {
                      setC3Ans(opt.id);
                      if (opt.id === 'A') {
                        setC3Res(
                          `正确！理论计算结果：450 MHz 为 ${c3Low.toFixed(2)} dB，3.5 GHz 为 ${c3High.toFixed(2)} dB（差 ${(c3High - c3Low).toFixed(1)} dB）。`,
                        );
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
              {c3Res && (
                <div
                  style={{
                    fontSize: 12,
                    color: 'var(--c-ink2)',
                    background: 'var(--c-sunk)',
                    padding: '7px 9px',
                    borderRadius: 6,
                  }}
                >
                  {c3Res}
                </div>
              )}
            </div>

            {/* C4 */}
            <div
              style={{
                padding: 14,
                borderRadius: 8,
                border: '1px solid var(--c-rule)',
                background: 'var(--c-panel)',
                display: 'flex',
                flexDirection: 'column',
                gap: 8,
              }}
            >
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
                  {
                    id: 'B',
                    label: `B. 不可以，150 km 已超过 1 MHz 平地适用上限 ${c4ValidMax.toFixed(0)} km，需 ITU-R P.368 球面绕射曲线`,
                  },
                  { id: 'C', label: 'C. 只要改成水平极化就能用平地公式' },
                ].map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    className={`ibtn sm${c4Ans === opt.id ? ' on' : ''}`}
                    style={{
                      justifyContent: 'flex-start',
                      height: 'auto',
                      padding: '6px 10px',
                      textAlign: 'left',
                    }}
                    onClick={() => {
                      setC4Ans(opt.id);
                      if (opt.id === 'B') {
                        setC4Res(
                          `正确！1 MHz 平地诺顿模型上限为 80 / ∛1 = 80 km，150 km 必须引入球面地球绕射修正（ITU-R P.368）。`,
                        );
                        onChallengeScore?.('C4', 100);
                      } else {
                        setC4Res('平地模型忽略了地球曲率，超过 80 / ∛f_MHz km 后必须改用球面绕射模型。');
                      }
                    }}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
              {c4Res && (
                <div
                  style={{
                    fontSize: 12,
                    color: 'var(--c-ink2)',
                    background: 'var(--c-sunk)',
                    padding: '7px 9px',
                    borderRadius: 6,
                  }}
                >
                  {c4Res}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </MathProse>
  );
}

function StreetCheck({
  result,
  reflected,
}: {
  result: NonNullable<ReturnType<typeof inspectStreet>>;
  reflected: boolean;
}) {
  const { samples, worst } = result;
  const min = Math.min(-6, Math.floor(worst.margin) - 1);
  const max = Math.max(6, Math.ceil(Math.max(...samples.map((p) => p.margin))) + 1);
  const X = (i: number) => 36 + i * 1.42;
  const Y = (margin: number) => 20 + (112 * (max - margin)) / (max - min);
  const line = samples
    .map((p, i) => (i ? 'L' : 'M') + X(i).toFixed(1) + ' ' + Y(p.margin).toFixed(2))
    .join(' ');
  return (
    <div className="ch9-checkplot">
      <svg viewBox="0 0 500 170" role="img" aria-label={result.summary}>
        <rect x="36" y={Y(0)} width="426" height={132 - Y(0)} fill="#c5611715" />
        <path d={'M36 ' + Y(0) + 'H462'} stroke="#b9571d" strokeDasharray="4 3" />
        <text x="34" y={Y(0) - 5} fill="var(--c-ink2)" fontSize="13" textAnchor="end">
          0
        </text>
        <path d={line} fill="none" stroke="#276fa8" strokeWidth="2.5" />
        {[0, 150, 300].map((i) => (
          <g key={i}>
            <path d={'M' + X(i) + ' 16V136'} stroke="var(--c-ink3)" opacity=".5" strokeDasharray="4 4" />
            <circle cx={X(i)} cy={Y(samples[i].margin)} r="5" fill="#246797" stroke="white" />
            <text x={X(i)} y="156" textAnchor="middle" fill="var(--c-ink)" fontSize="14">
              {samples[i].dM.toFixed(2)} m
            </text>
          </g>
        ))}
        <circle cx={X(samples.indexOf(worst))} cy={Y(worst.margin)} r="5" fill="#be4c0c" stroke="white" />
      </svg>
      <div>
        <strong>{result.summary}</strong>
        <p>蓝点标出原来的三处位置，橙点是本次最低读数，虚线是 0 dB 余量。</p>
        <p>
          {!reflected
            ? '反射已关闭。恢复反射再做一次，才符合本次街道验收条件。'
            : worst.margin < 0
              ? '局部仍低于门限。固定发射功率和距离，只换极化，看看最差读数是否改善。'
              : '这一轮采样均达到门限。有限的采样仍可能漏过更窄的谷，现场还要连续走测。'}
        </p>
      </div>
    </div>
  );
}
