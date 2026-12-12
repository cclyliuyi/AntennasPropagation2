import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowUpRight,
  CheckCircle2,
  Copy,
  Download,
  FileText,
  Plus,
  ShieldAlert,
  Trash2,
} from 'lucide-react';
import {
  CH03_WORKSHOP_CASES,
  type Ch03WorkshopCase,
} from '../../data/ch03Data.ts';
import {
  C0,
  apertureLimit,
  evaluateLinkBudget,
  type LinkBudgetInput,
} from '../../kernel/metrics/index.ts';
import { MathProse } from '../RichText.tsx';
import { WorkshopVisualShowcase } from '../WorkshopVisualShowcase.tsx';

interface NamedLossItem {
  id: string;
  name: string;
  db: number;
}

interface Ch03WorkshopProps {
  onSyncToS7: (preset: Record<string, unknown>) => void;
}

const VAGUE_LOSS_REGEX = /^(其他|其它|杂项|未命名|misc|other|tbd|\?+|-+)$/i;

export function Ch03Workshop({ onSyncToS7 }: Ch03WorkshopProps) {
  const [caseId, setCaseId] = useState<'W1' | 'W2' | 'W3'>('W1');
  const activeCase = CH03_WORKSHOP_CASES.find((c) => c.id === caseId) ?? CH03_WORKSHOP_CASES[0];

  // Node 1 — 需求翻译
  const [mode, setMode] = useState<'comm' | 'radar'>(activeCase.mode);
  const [reqMode, setReqMode] = useState<'snr' | 'sensitivity'>(activeCase.reqMode);
  const [reqSnrDb, setReqSnrDb] = useState(activeCase.reqSnrDb);
  const [sensitivityDbm, setSensitivityDbm] = useState(activeCase.sensitivityDbm);
  const [targetMarginDb, setTargetMarginDb] = useState(activeCase.targetMarginDb);
  const [sigmaDbsm, setSigmaDbsm] = useState(activeCase.sigmaDbsm);

  // Node 2 — 频率与路径
  const [freqGhz, setFreqGhz] = useState(activeCase.freqGhz);
  const [distanceKm, setDistanceKm] = useState(activeCase.distanceKm);

  // Node 3 — 噪声底
  const [bwMhz, setBwMhz] = useState(activeCase.bwMhz);
  const [nfDb, setNfDb] = useState(activeCase.nfDb);
  const [tAntK, setTAntK] = useState(290);

  // Node 4 — 发射功率与增益分配（带口径物理上限校验）
  const [ptDbm, setPtDbm] = useState(activeCase.ptDbm);
  const [gtDbi, setGtDbi] = useState(activeCase.defaultTxGain);
  const [grDbi, setGrDbi] = useState(activeCase.defaultRxGain);
  const [maxTxDiamM, setMaxTxDiamM] = useState(0.2);
  const [maxRxDiamM, setMaxRxDiamM] = useState(0.6);
  const [etaAp, setEtaAp] = useState(0.6);

  // Node 5 — 具名损耗清单（铁律 #3：拒绝“其他 X dB”）
  const [losses, setLosses] = useState<NamedLossItem[]>([
    { id: 'l1', name: '馈线与接头损耗', db: 0.8 },
    { id: 'l2', name: '极化失配（机载滚转/圆极化）', db: activeCase.defaultPolLossDb },
    { id: 'l3', name: '指向误差损耗', db: 0.5 },
  ]);
  const [newLossName, setNewLossName] = useState('');
  const [newLossDb, setNewLossDb] = useState(1.0);
  const [lossRejectMsg, setLossRejectMsg] = useState<string | null>(null);

  // Chapter 9 / 10 / 12 unlocked propagation slots
  const [groundSlotDb, setGroundSlotDb] = useState(activeCase.defaultSlots.groundLossDb);
  const [atmoSlotDb, setAtmoSlotDb] = useState(activeCase.defaultSlots.atmoLossDb);
  const [fadingSlotDb, setFadingSlotDb] = useState(activeCase.defaultSlots.fadingLossDb);

  // Node 6 — 工程终审与“下一个 3 dB 从哪来”
  const [next3DbPlan, setNext3DbPlan] = useState(
    '若仍缺 3 dB，优先考虑把接收抛物面直径放大 √2 倍（面积翻倍，+3 dB，波束缩窄至 0.71×），同时评估伺服跟踪与风载成本。',
  );
  const [copied, setCopied] = useState(false);

  const loadCase = (c: Ch03WorkshopCase) => {
    setCaseId(c.id);
    setMode(c.mode);
    setReqMode(c.reqMode);
    setReqSnrDb(c.reqSnrDb);
    setSensitivityDbm(c.sensitivityDbm);
    setTargetMarginDb(c.targetMarginDb);
    setSigmaDbsm(c.sigmaDbsm);
    setFreqGhz(c.freqGhz);
    setDistanceKm(c.distanceKm);
    setBwMhz(c.bwMhz);
    setNfDb(c.nfDb);
    setTAntK(290);
    setPtDbm(c.ptDbm);
    setGtDbi(c.defaultTxGain);
    setGrDbi(c.defaultRxGain);
    setMaxTxDiamM(c.id === 'W3' ? 0.6 : c.id === 'W2' ? 0.4 : 0.15);
    setMaxRxDiamM(c.id === 'W3' ? 0.6 : c.id === 'W2' ? 0.4 : 0.65);
    setLosses([
      { id: 'l1', name: '馈线与接头损耗', db: c.id === 'W3' ? 1.5 : 0.5 },
      ...(c.defaultPolLossDb > 0
        ? [{ id: 'l2', name: '极化失配损耗（线对圆抗滚转）', db: c.defaultPolLossDb }]
        : []),
    ]);
    setGroundSlotDb(c.defaultSlots.groundLossDb);
    setAtmoSlotDb(c.defaultSlots.atmoLossDb);
    setFadingSlotDb(c.defaultSlots.fadingLossDb);
    setLossRejectMsg(null);
  };

  // Physics checks via real kernel
  const freqHz = freqGhz * 1e9;
  const lam = C0 / freqHz;

  const computeRequiredDiamM = (gDbi: number) => {
    const gLin = Math.pow(10, gDbi / 10);
    return (lam / Math.PI) * Math.sqrt(gLin / Math.max(0.1, etaAp));
  };

  const txReqDiamM = computeRequiredDiamM(gtDbi);
  const rxReqDiamM = computeRequiredDiamM(grDbi);
  const txLimit = useMemo(
    () => apertureLimit(freqGhz, Math.PI * 0.25 * maxTxDiamM * maxTxDiamM, gtDbi),
    [freqGhz, maxTxDiamM, gtDbi],
  );
  const rxLimit = useMemo(
    () => apertureLimit(freqGhz, Math.PI * 0.25 * maxRxDiamM * maxRxDiamM, grDbi),
    [freqGhz, maxRxDiamM, grDbi],
  );
  const rxHpbwEstDeg = Math.min(180, (70 * lam) / Math.max(1e-4, rxReqDiamM));
  const txHpbwEstDeg = Math.min(180, (70 * lam) / Math.max(1e-4, txReqDiamM));

  const txViolatesSize = gtDbi > 6 && (!txLimit.feasible || txReqDiamM > maxTxDiamM);
  const rxViolatesSize = grDbi > 6 && (!rxLimit.feasible || rxReqDiamM > maxRxDiamM);
  const rxNarrowBeamWarn = grDbi >= 18 && rxHpbwEstDeg < 10;

  const hasVagueLoss = losses.some((l) => VAGUE_LOSS_REGEX.test(l.name.trim()) || l.name.trim().length < 2);
  const namedLossSumDb = losses.reduce((s, l) => s + Math.max(0, l.db), 0);

  const linkInput: LinkBudgetInput = useMemo(
    () => ({
      mode,
      apertureMode: 'fixed_gain',
      freqHz,
      distanceM: distanceKm * 1000,
      ptDbm,
      txFeederLossDb: namedLossSumDb,
      txMismatchLossDb: 0,
      gtDbi,
      grDbi: mode === 'radar' ? gtDbi : grDbi,
      txDiamM: txReqDiamM,
      rxDiamM: mode === 'radar' ? txReqDiamM : rxReqDiamM,
      txEtaAp: etaAp,
      rxEtaAp: etaAp,
      polLossDb: 0,
      pointingLossDb: 0,
      rxMismatchLossDb: 0,
      rxFeederLossDb: 0,
      sigmaDbsm,
      noiseMode: 'tsys',
      tSysK: tAntK + 290 * (Math.pow(10, nfDb / 10) - 1),
      nfDb,
      bwHz: bwMhz * 1e6,
      reqMode,
      requiredSnrDb: reqSnrDb,
      sensitivityDbm,
      slots: {
        groundLossDb: groundSlotDb,
        atmoLossDb: atmoSlotDb,
        fadingLossDb: fadingSlotDb,
      },
    }),
    [
      mode,
      freqHz,
      distanceKm,
      ptDbm,
      gtDbi,
      grDbi,
      txReqDiamM,
      rxReqDiamM,
      etaAp,
      namedLossSumDb,
      bwMhz,
      tAntK,
      nfDb,
      reqMode,
      reqSnrDb,
      sensitivityDbm,
      sigmaDbsm,
      groundSlotDb,
      atmoSlotDb,
      fadingSlotDb,
    ],
  );

  const linkRes = useMemo(() => evaluateLinkBudget(linkInput), [linkInput]);
  const marginOk = linkRes.marginDb >= targetMarginDb - 0.05;
  const allPhysicsClear = !txViolatesSize && !rxViolatesSize && !hasVagueLoss && linkRes.conservationErrorDb < 1e-9;

  const addLossItem = () => {
    const trimmed = newLossName.trim();
    if (!trimmed || VAGUE_LOSS_REGEX.test(trimmed)) {
      setLossRejectMsg('规范校验提示：每一项损耗均须明确物理来源（如“馈线插损”、“极化失配”、“雨衰”），不得笼统填写“其他 X dB”。');
      return;
    }
    setLosses((prev) => [...prev, { id: `l_${Date.now()}`, name: trimmed, db: Math.max(0, newLossDb) }]);
    setNewLossName('');
    setNewLossDb(1.0);
    setLossRejectMsg(null);
  };

  // Generate structured Markdown 《链路预算论证单》
  const reportMarkdown = useMemo(() => {
    const lossLines = losses.map((l) => `  - ${l.name}：-${l.db.toFixed(2)} dB`).join('\n');
    const slotLines = [
      groundSlotDb > 0 ? `  - [Ch9 地面/绕射槽位]：-${groundSlotDb.toFixed(2)} dB` : null,
      atmoSlotDb > 0 ? `  - [Ch10 大气/雨衰槽位]：-${atmoSlotDb.toFixed(2)} dB` : null,
      fadingSlotDb > 0 ? `  - [Ch12 阴影/多径槽位]：-${fadingSlotDb.toFixed(2)} dB` : null,
    ]
      .filter(Boolean)
      .join('\n');

    return `# 链路预算论证单 · ${activeCase.title}

## 1. 系统需求与体制
- 体制：${mode === 'radar' ? '单基地雷达（双向 R⁻⁴）' : '单程通信（弗里斯 R⁻²）'}
- 工作频率：${freqGhz.toFixed(3)} GHz（波长 λ = ${(lam * 100).toFixed(2)} cm）
- 目标距离：${distanceKm.toFixed(3)} km
- 门限要求：${reqMode === 'snr' ? `SNR ≥ ${reqSnrDb.toFixed(1)} dB` : `灵敏度 P_min = ${sensitivityDbm.toFixed(1)} dBm`}，目标余量 ≥ ${targetMarginDb.toFixed(1)} dB${mode === 'radar' ? `，目标 RCS σ = ${sigmaDbsm.toFixed(1)} dBsm` : ''}

## 2. 功率、口径与物理自洽核查
- 发射功率 P_t：${ptDbm.toFixed(2)} dBm
- 发射增益 G_t：${gtDbi.toFixed(2)} dBi（η_ap=${(etaAp * 100).toFixed(0)}% 所需最小等效口径 ${(txReqDiamM * 100).toFixed(1)} cm，上限 ${(maxTxDiamM * 100).toFixed(0)} cm → ${txViolatesSize ? '⚠ 超出口径上限' : '✓ 物理可行'}）
- 接收增益 G_r：${(mode === 'radar' ? gtDbi : grDbi).toFixed(2)} dBi（所需最小等效口径 ${((mode === 'radar' ? txReqDiamM : rxReqDiamM) * 100).toFixed(1)} cm，估计 HPBW ≈ ${(mode === 'radar' ? txHpbwEstDeg : rxHpbwEstDeg).toFixed(1)}° → ${rxViolatesSize ? '⚠ 超出口径上限' : '✓ 物理可行'}）
- EIRP：${linkRes.eirpDbm.toFixed(2)} dBm

## 3. 噪声底与具名损耗清单（严格核验）
- 信号带宽 B：${bwMhz} MHz；天线噪声温度 T_A = ${tAntK} K；接收机 NF = ${nfDb.toFixed(1)} dB
- 系统噪声温度 T_sys = ${linkRes.tSysEffectiveK.toFixed(1)} K；噪声底 N = ${linkRes.noiseDbm.toFixed(2)} dBm
- 具名附加损耗合计：-${namedLossSumDb.toFixed(2)} dB
${lossLines || '  - （无额外内部损耗）'}
${slotLines ? `- 后续章节传播损耗槽位：\n${slotLines}` : '- 传播损耗槽位：0 dB（纯自由空间基准）'}

## 4. 端到端核验结果
- 自由空间路径损耗 FSPL：${linkRes.fsplDb.toFixed(2)} dB
- 接收功率 P_r：${linkRes.prDbm.toFixed(2)} dBm
- 输出信噪比 SNR：${linkRes.snrDb.toFixed(2)} dB
- 链路余量 Margin：${linkRes.marginDb >= 0 ? '+' : ''}${linkRes.marginDb.toFixed(2)} dB（${marginOk ? '达标' : '不足'}）
- 极限距离（0 dB 余量）：${(linkRes.maxRangeM / 1000).toFixed(2)} km
- 功率守恒核算残差：${linkRes.conservationErrorDb.toExponential(2)} dB（< 10⁻⁹ dB ✓）

## 5. 工程取舍与“下一个 3 dB 从哪来”
${next3DbPlan}
`;
  }, [
    activeCase.title,
    mode,
    freqGhz,
    lam,
    distanceKm,
    reqMode,
    reqSnrDb,
    sensitivityDbm,
    targetMarginDb,
    sigmaDbsm,
    ptDbm,
    gtDbi,
    grDbi,
    etaAp,
    txReqDiamM,
    rxReqDiamM,
    txHpbwEstDeg,
    rxHpbwEstDeg,
    maxTxDiamM,
    txViolatesSize,
    rxViolatesSize,
    linkRes,
    bwMhz,
    tAntK,
    nfDb,
    namedLossSumDb,
    losses,
    groundSlotDb,
    atmoSlotDb,
    fadingSlotDb,
    marginOk,
    next3DbPlan,
  ]);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(reportMarkdown);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      setCopied(false);
    }
  };

  const handleDownload = () => {
    const blob = new Blob([reportMarkdown], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `ch03_link_budget_${caseId}.md`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <MathProse>
    <div className="card" id="ch03-workshop">
      <div className="card-h">
        <span className="tag">3.W 工程决策画布</span>
        <span>六节点《链路预算论证单》综合设计实验 · 口径物理约束校验与定量核验</span>
        <span style={{ flex: 1 }} />
        <button
          type="button"
          className="ibtn sm"
          onClick={() =>
            onSyncToS7({
              mode,
              apertureMode: 'fixed_gain',
              freqHz,
              distanceM: distanceKm * 1000,
              ptDbm,
              gtDbi,
              grDbi: mode === 'radar' ? gtDbi : grDbi,
              bwHz: bwMhz * 1e6,
              sigmaDbsm,
            })
          }
        >
          <ArrowUpRight size={13} /> 同步当前参数到 S7 瀑布
        </button>
      </div>

      <div className="card-b" style={{ display: 'grid', gap: 16 }}>
        {/* Case selector */}
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, alignItems: 'center' }}>
          <span style={{ fontSize: 12.5, fontWeight: 700, color: 'var(--c-ink2)' }}>官方综合设计实验案例：</span>
          {CH03_WORKSHOP_CASES.map((c) => (
            <button
              key={c.id}
              type="button"
              className={`ibtn sm ${caseId === c.id ? 'primary' : ''}`}
              onClick={() => loadCase(c)}
            >
              {c.title}
            </button>
          ))}
        </div>

        <div
          style={{
            padding: '10px 14px',
            borderRadius: 6,
            background: 'var(--c-sunk)',
            borderLeft: '3px solid var(--c-beam)',
            fontSize: 13,
            lineHeight: '21px',
          }}
        >
          <div style={{ fontWeight: 700, marginBottom: 4 }}>
            任务书 · {activeCase.title}{' '}
            <span style={{ fontWeight: 500, color: 'var(--c-ink2)', fontSize: 12 }}>（{activeCase.tag}）</span>
          </div>
          <div>{activeCase.brief}</div>
        </div>

        <WorkshopVisualShowcase
          chapter={3}
          caseId={caseId}
          liveMetrics={[
            { label: '频率', value: `${freqGhz.toFixed(2)} GHz` },
            { label: '距离', value: `${distanceKm.toFixed(1)} km` },
            { label: '发/收增益', value: `${gtDbi.toFixed(1)} / ${(mode === 'radar' ? gtDbi : grDbi).toFixed(1)} dBi` },
            { label: '链路余量', value: `${linkRes.marginDb >= 0 ? '+' : ''}${linkRes.marginDb.toFixed(1)} dB` },
          ]}
        />

        {/* 6-node structured canvas grid */}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(290px, 1fr))', gap: 12 }}>
          {/* Node 1: 需求翻译 */}
          <div style={{ padding: 12, borderRadius: 6, border: '1px solid var(--c-line)', background: 'var(--c-paper)', display: 'grid', gap: 8 }}>
            <div style={{ fontWeight: 700, fontSize: 13, color: 'var(--c-beam)' }}>节点 1 · 需求翻译</div>
            <div style={{ display: 'flex', gap: 6 }}>
              <button type="button" className={`ibtn sm ${mode === 'comm' ? 'primary' : ''}`} onClick={() => setMode('comm')}>
                单程通信
              </button>
              <button type="button" className={`ibtn sm ${mode === 'radar' ? 'primary' : ''}`} onClick={() => setMode('radar')}>
                单基地雷达
              </button>
              <button
                type="button"
                className={`ibtn sm ${reqMode === 'snr' ? 'primary' : ''}`}
                onClick={() => setReqMode(reqMode === 'snr' ? 'sensitivity' : 'snr')}
              >
                {reqMode === 'snr' ? '按 SNR 门限' : '按灵敏度门限'}
              </button>
            </div>
            {reqMode === 'snr' ? (
              <label style={{ fontSize: 12, display: 'grid', gap: 3 }}>
                <span>要求最小 SNR：<strong className="num">{reqSnrDb.toFixed(1)} dB</strong></span>
                <input className="sl" type="range" min={-15} max={30} step={0.5} value={reqSnrDb} onChange={(e) => setReqSnrDb(Number(e.target.value))} />
              </label>
            ) : (
              <label style={{ fontSize: 12, display: 'grid', gap: 3 }}>
                <span>接收灵敏度 P_min：<strong className="num">{sensitivityDbm.toFixed(1)} dBm</strong></span>
                <input className="sl" type="range" min={-145} max={-65} step={1} value={sensitivityDbm} onChange={(e) => setSensitivityDbm(Number(e.target.value))} />
              </label>
            )}
            <label style={{ fontSize: 12, display: 'grid', gap: 3 }}>
              <span>设计余量目标：<strong className="num">{targetMarginDb.toFixed(1)} dB</strong></span>
              <input className="sl" type="range" min={0} max={25} step={1} value={targetMarginDb} onChange={(e) => setTargetMarginDb(Number(e.target.value))} />
            </label>
            {mode === 'radar' && (
              <label style={{ fontSize: 12, display: 'grid', gap: 3 }}>
                <span>目标 RCS σ：<strong className="num">{sigmaDbsm.toFixed(1)} dBsm</strong>（{Math.pow(10, sigmaDbsm / 10).toFixed(3)} m²）</span>
                <input className="sl" type="range" min={-30} max={20} step={1} value={sigmaDbsm} onChange={(e) => setSigmaDbsm(Number(e.target.value))} />
              </label>
            )}
          </div>

          {/* Node 2: 频率与路径 */}
          <div style={{ padding: 12, borderRadius: 6, border: '1px solid var(--c-line)', background: 'var(--c-paper)', display: 'grid', gap: 8 }}>
            <div style={{ fontWeight: 700, fontSize: 13, color: 'var(--c-beam)' }}>节点 2 · 频率与路径</div>
            <label style={{ fontSize: 12, display: 'grid', gap: 3 }}>
              <span>工作频率 f：<strong className="num">{freqGhz.toFixed(3)} GHz</strong>（λ = {(lam * 100).toFixed(2)} cm）</span>
              <input className="sl" type="range" min={0.4} max={28} step={0.05} value={freqGhz} onChange={(e) => setFreqGhz(Number(e.target.value))} />
            </label>
            <label style={{ fontSize: 12, display: 'grid', gap: 3 }}>
              <span>链路距离 d：<strong className="num">{distanceKm.toFixed(2)} km</strong></span>
              <input className="sl" type="range" min={0.2} max={30} step={0.1} value={distanceKm} onChange={(e) => setDistanceKm(Number(e.target.value))} />
            </label>
            <div style={{ padding: '6px 10px', borderRadius: 4, background: 'var(--c-sunk)', fontSize: 12 }}>
              自由空间单程损耗 FSPL = <strong className="num">{linkRes.fsplDb.toFixed(2)} dB</strong>
              <br />
              远场判据参考 d_ff ≈ <strong className="num">{linkRes.farFieldMinM.toFixed(2)} m</strong>（{linkRes.inNearFieldWarning ? '⚠ 近场！' : '✓ 满足远场'}）
            </div>
          </div>

          {/* Node 3: 噪声底 */}
          <div style={{ padding: 12, borderRadius: 6, border: '1px solid var(--c-line)', background: 'var(--c-paper)', display: 'grid', gap: 8 }}>
            <div style={{ fontWeight: 700, fontSize: 13, color: 'var(--c-beam)' }}>节点 3 · 接收机噪声底</div>
            <label style={{ fontSize: 12, display: 'grid', gap: 3 }}>
              <span>信号带宽 B：<strong className="num">{bwMhz} MHz</strong></span>
              <input className="sl" type="range" min={0.125} max={100} step={0.125} value={bwMhz} onChange={(e) => setBwMhz(Number(e.target.value))} />
            </label>
            <label style={{ fontSize: 12, display: 'grid', gap: 3 }}>
              <span>接收机噪声系数 NF：<strong className="num">{nfDb.toFixed(1)} dB</strong></span>
              <input className="sl" type="range" min={0.5} max={12} step={0.5} value={nfDb} onChange={(e) => setNfDb(Number(e.target.value))} />
            </label>
            <label style={{ fontSize: 12, display: 'grid', gap: 3 }}>
              <span>天线噪声温度 T_A：<strong className="num">{tAntK} K</strong></span>
              <input className="sl" type="range" min={20} max={350} step={10} value={tAntK} onChange={(e) => setTAntK(Number(e.target.value))} />
            </label>
            <div style={{ padding: '6px 10px', borderRadius: 4, background: 'var(--c-sunk)', fontSize: 12 }}>
              T_sys = <strong className="num">{linkRes.tSysEffectiveK.toFixed(1)} K</strong> · 噪声底 N ={' '}
              <strong className="num">{linkRes.noiseDbm.toFixed(2)} dBm</strong>
            </div>
          </div>

          {/* Node 4: 增益分配 + 口径物理约束校验 */}
          <div style={{ padding: 12, borderRadius: 6, border: `1px solid ${txViolatesSize || rxViolatesSize ? 'var(--c-danger)' : 'var(--c-line)'}`, background: 'var(--c-paper)', display: 'grid', gap: 8 }}>
            <div style={{ fontWeight: 700, fontSize: 13, color: 'var(--c-amp)' }}>节点 4 · 功率与增益分配（口径物理约束校验）</div>
            <label style={{ fontSize: 12, display: 'grid', gap: 3 }}>
              <span>发射功率 P_t：<strong className="num">{ptDbm.toFixed(1)} dBm</strong></span>
              <input className="sl" type="range" min={0} max={55} step={1} value={ptDbm} onChange={(e) => setPtDbm(Number(e.target.value))} />
            </label>
            <label style={{ fontSize: 12, display: 'grid', gap: 3 }}>
              <span>
                {mode === 'radar' ? '收发共用增益 G' : '发射增益 G_t'}：<strong className="num">{gtDbi.toFixed(1)} dBi</strong>（最小口径{' '}
                {(txReqDiamM * 100).toFixed(1)} cm，上限 {(maxTxDiamM * 100).toFixed(0)} cm）
              </span>
              <input className="sl" type="range" min={0} max={42} step={0.5} value={gtDbi} onChange={(e) => setGtDbi(Number(e.target.value))} />
            </label>
            {mode === 'comm' && (
              <label style={{ fontSize: 12, display: 'grid', gap: 3 }}>
                <span>
                  接收增益 G_r：<strong className="num">{grDbi.toFixed(1)} dBi</strong>（最小口径{' '}
                  {(rxReqDiamM * 100).toFixed(1)} cm，上限 {(maxRxDiamM * 100).toFixed(0)} cm）
                </span>
                <input className="sl" type="range" min={0} max={42} step={0.5} value={grDbi} onChange={(e) => setGrDbi(Number(e.target.value))} />
              </label>
            )}
            <div style={{ display: 'flex', gap: 8, fontSize: 11.5 }}>
              <label style={{ flex: 1 }}>
                发射空间上限 (cm)
                <input
                  type="number"
                  min={5}
                  max={500}
                  value={Math.round(maxTxDiamM * 100)}
                  onChange={(e) => setMaxTxDiamM(Math.max(0.05, Number(e.target.value) / 100))}
                  style={{ width: '100%', padding: '3px 6px', border: '1px solid var(--c-line)', borderRadius: 4, background: 'var(--c-sunk)', color: 'var(--c-ink)' }}
                />
              </label>
              <label style={{ flex: 1 }}>
                接收空间上限 (cm)
                <input
                  type="number"
                  min={5}
                  max={500}
                  value={Math.round(maxRxDiamM * 100)}
                  onChange={(e) => setMaxRxDiamM(Math.max(0.05, Number(e.target.value) / 100))}
                  style={{ width: '100%', padding: '3px 6px', border: '1px solid var(--c-line)', borderRadius: 4, background: 'var(--c-sunk)', color: 'var(--c-ink)' }}
                />
              </label>
            </div>
            {(txViolatesSize || rxViolatesSize) && (
              <div style={{ padding: '7px 10px', borderRadius: 5, background: 'rgba(181,64,46,0.12)', color: 'var(--c-danger)', fontSize: 12, display: 'flex', gap: 6, alignItems: 'flex-start' }}>
                <ShieldAlert size={15} style={{ flexShrink: 0, marginTop: 2 }} />
                <span>
                  <strong>口径物理上限校验提示：</strong>
                  在 {freqGhz.toFixed(2)} GHz（η_ap = {(etaAp * 100).toFixed(0)}%）下，你填写的增益对应口径已超过设定尺寸上限！请降低增益、提高频段或增大安装空间。
                </span>
              </div>
            )}
            {rxNarrowBeamWarn && !rxViolatesSize && (
              <div style={{ padding: '6px 10px', borderRadius: 5, background: 'rgba(217,119,6,0.12)', color: 'var(--c-warn)', fontSize: 12, display: 'flex', gap: 6 }}>
                <AlertTriangle size={14} style={{ flexShrink: 0, marginTop: 2 }} />
                <span>
                  接收端估计 HPBW ≈ <strong>{rxHpbwEstDeg.toFixed(1)}°</strong>（窄于 10°），须配置自动跟踪云台或对准机构，否则极易掉出主瓣。
                </span>
              </div>
            )}
          </div>

          {/* Node 5: 具名损耗清单 */}
          <div style={{ padding: 12, borderRadius: 6, border: '1px solid var(--c-line)', background: 'var(--c-paper)', display: 'grid', gap: 8 }}>
            <div style={{ fontWeight: 700, fontSize: 13, color: 'var(--c-amp)' }}>节点 5 · 具名损耗清单（拒绝“其他 X dB”）</div>
            <div style={{ display: 'grid', gap: 5 }}>
              {losses.map((item) => (
                <div key={item.id} style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 12, padding: '4px 8px', borderRadius: 4, background: 'var(--c-sunk)' }}>
                  <span style={{ flex: 1 }}>{item.name}</span>
                  <strong className="num">−{item.db.toFixed(2)} dB</strong>
                  <button
                    type="button"
                    className="ibtn sm ghost"
                    aria-label={`删除 ${item.name}`}
                    onClick={() => setLosses((prev) => prev.filter((x) => x.id !== item.id))}
                  >
                    <Trash2 size={12} />
                  </button>
                </div>
              ))}
            </div>
            <div style={{ display: 'flex', gap: 6 }}>
              <input
                type="text"
                placeholder="损耗物理名称（如：馈线插损）"
                value={newLossName}
                onChange={(e) => setNewLossName(e.target.value)}
                style={{ flex: 1, minWidth: 110, padding: '4px 8px', fontSize: 12, border: '1px solid var(--c-line)', borderRadius: 4, background: 'var(--c-sunk)', color: 'var(--c-ink)' }}
              />
              <input
                type="number"
                step={0.1}
                min={0}
                max={40}
                value={newLossDb}
                onChange={(e) => setNewLossDb(Number(e.target.value))}
                style={{ width: 64, padding: '4px 6px', fontSize: 12, border: '1px solid var(--c-line)', borderRadius: 4, background: 'var(--c-sunk)', color: 'var(--c-ink)' }}
              />
              <button type="button" className="ibtn sm" onClick={addLossItem}>
                <Plus size={12} /> 定量核算
              </button>
            </div>
            {lossRejectMsg && (
              <div style={{ fontSize: 11.5, color: 'var(--c-danger)', background: 'rgba(181,64,46,0.1)', padding: '5px 8px', borderRadius: 4 }}>
                {lossRejectMsg}
              </div>
            )}
            <div style={{ borderTop: '1px dashed var(--c-line)', paddingTop: 6, display: 'grid', gap: 4 }}>
              <div style={{ fontSize: 11.5, color: 'var(--c-ink2)', fontWeight: 600 }}>后续章节传播损耗槽位（Ch 9 / 10 / 12）：</div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 6, fontSize: 11 }}>
                <label>
                  Ch9 地面/绕射
                  <input type="number" min={0} max={50} step={1} value={groundSlotDb} onChange={(e) => setGroundSlotDb(Math.max(0, Number(e.target.value)))} style={{ width: '100%', padding: '3px 5px', border: '1px solid var(--c-line)', borderRadius: 4, background: 'var(--c-sunk)', color: 'var(--c-ink)' }} />
                </label>
                <label>
                  Ch10 大气/雨衰
                  <input type="number" min={0} max={40} step={0.5} value={atmoSlotDb} onChange={(e) => setAtmoSlotDb(Math.max(0, Number(e.target.value)))} style={{ width: '100%', padding: '3px 5px', border: '1px solid var(--c-line)', borderRadius: 4, background: 'var(--c-sunk)', color: 'var(--c-ink)' }} />
                </label>
                <label>
                  Ch12 阴影/多径
                  <input type="number" min={0} max={40} step={1} value={fadingSlotDb} onChange={(e) => setFadingSlotDb(Math.max(0, Number(e.target.value)))} style={{ width: '100%', padding: '3px 5px', border: '1px solid var(--c-line)', borderRadius: 4, background: 'var(--c-sunk)', color: 'var(--c-ink)' }} />
                </label>
              </div>
            </div>
          </div>

          {/* Node 6: 余量与终审 */}
          <div style={{ padding: 12, borderRadius: 6, border: `1px solid ${marginOk && allPhysicsClear ? 'var(--c-ok)' : 'var(--c-line)'}`, background: 'var(--c-paper)', display: 'grid', gap: 8 }}>
            <div style={{ fontWeight: 700, fontSize: 13, color: 'var(--c-geom)' }}>节点 6 · 余量终审与“下一个 3 dB 从哪来”</div>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 6, fontSize: 12 }}>
              <div style={{ padding: '6px 8px', borderRadius: 4, background: 'var(--c-sunk)' }}>
                接收功率 P_r
                <div className="num" style={{ fontSize: 15, fontWeight: 700 }}>{linkRes.prDbm.toFixed(2)} dBm</div>
              </div>
              <div style={{ padding: '6px 8px', borderRadius: 4, background: 'var(--c-sunk)' }}>
                链路余量 Margin
                <div className="num" style={{ fontSize: 15, fontWeight: 700, color: marginOk ? 'var(--c-ok)' : 'var(--c-danger)' }}>
                  {linkRes.marginDb >= 0 ? '+' : ''}
                  {linkRes.marginDb.toFixed(2)} dB
                </div>
              </div>
              <div style={{ padding: '6px 8px', borderRadius: 4, background: 'var(--c-sunk)' }}>
                输出 SNR
                <div className="num" style={{ fontWeight: 700 }}>{linkRes.snrDb.toFixed(2)} dB</div>
              </div>
              <div style={{ padding: '6px 8px', borderRadius: 4, background: 'var(--c-sunk)' }}>
                极限距离 (0 dB 余量)
                <div className="num" style={{ fontWeight: 700 }}>{(linkRes.maxRangeM / 1000).toFixed(2)} km</div>
              </div>
            </div>
            <label style={{ fontSize: 12, display: 'grid', gap: 4 }}>
              <span>你的工程判断：如果还要多榨出 3 dB，优先动哪一项？</span>
              <textarea
                rows={2}
                value={next3DbPlan}
                onChange={(e) => setNext3DbPlan(e.target.value)}
                style={{ width: '100%', padding: '6px 8px', fontSize: 12, borderRadius: 4, border: '1px solid var(--c-line)', background: 'var(--c-sunk)', color: 'var(--c-ink)', resize: 'vertical' }}
              />
            </label>
            <div style={{ fontSize: 11.5, color: 'var(--c-ink2)', lineHeight: '18px' }}>
              <strong>参考取舍提示：</strong>
              {activeCase.keyTradeoff}
            </div>
          </div>
        </div>

        {/* Live Report Export Bar */}
        <div
          style={{
            padding: '12px 14px',
            borderRadius: 6,
            background: 'var(--c-sunk)',
            display: 'flex',
            flexWrap: 'wrap',
            alignItems: 'center',
            gap: 10,
          }}
        >
          <FileText size={16} style={{ color: 'var(--c-beam)' }} />
          <div style={{ flex: 1, minWidth: 220, fontSize: 12.5 }}>
            <strong>《链路预算论证单》</strong> ·{' '}
            {marginOk && allPhysicsClear ? (
              <span style={{ color: 'var(--c-ok)', fontWeight: 700 }}>
                <CheckCircle2 size={13} style={{ display: 'inline', verticalAlign: '-2px' }} /> 物理自洽且余量达标（守恒误差 {linkRes.conservationErrorDb.toExponential(1)} dB）
              </span>
            ) : (
              <span style={{ color: 'var(--c-warn)', fontWeight: 600 }}>
                请检查{txViolatesSize || rxViolatesSize ? '口径上限' : ''}{!marginOk ? '余量目标' : ''}后导出
              </span>
            )}
          </div>
          <button type="button" className="ibtn sm" onClick={handleCopy}>
            <Copy size={13} /> {copied ? '已复制 Markdown' : '复制论证单'}
          </button>
          <button type="button" className="ibtn sm primary" onClick={handleDownload}>
            <Download size={13} /> 导出 .md
          </button>
        </div>
      </div>
    </div>
      </MathProse>
  );
}
