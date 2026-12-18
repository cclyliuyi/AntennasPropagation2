import { ChapterQuestionMap } from '../publication/ChapterQuestionMap.tsx';
import { scrollToChapterTarget as scrollToEl } from './scrollToChapterTarget.ts';
import { ChapterExperiment } from '../components/lesson/discovery/Discovery.tsx';
import { InquiryLesson } from '../components/lesson/InquiryLesson.tsx';
import { ChapterOpening } from '../publication/ChapterOpening.tsx';
import { ChapterNavControl } from '../publication/ChapterNavControl.tsx';
import { AntennaShowcasePlate } from '../components/AntennaShowcasePlate.tsx';
import { memo, useCallback, useEffect, useMemo, useState } from 'react';
import {
  Cpu,
  Moon,
  Sun,
  X,
} from 'lucide-react';
import {
  C0,
  SUBSTRATES,
  analyzePatch,
  cpAxialRatio,
  aipArrayAnalysis,
  analyzeSlotWaveguide,
} from '../kernel/index.ts';
import {
  CH07_SECTIONS,
  CH07_DERIVATIONS,
  CH07_MISCONCEPTIONS,
  CH07_WHAT_IF,
  CH07_MICRO_CHECKS,
  Ch07MainlineKey,
} from '../data/ch07Data.ts';
import { Formula } from '../components/Formula.tsx';
import { DerivationTheater } from '../components/DerivationTheater.tsx';
import {
  GateCard,
  MisconceptionCard,
  WhatIfStrip,
  MicroCheckGroup,
} from '../components/PedagogyCards.tsx';
import { TwinSlots } from './ch07/TwinSlots.tsx';
import { TerminalMap, ShortWall, PhysicalPatch, TurnReceiver, NarrowAperture, EfficiencyTest, TransferCheck } from './ch07/Scenes.tsx';
import { DerivationNotes } from './ch07/DerivationNotes.tsx';
import { DesignLink, ReferenceLink, useDesign, useTrial } from './ch07/SharedDesign.tsx';
import { patchExercise, feedResponse, fromBudget, fromFeed, onBlank } from './ch07/design.ts';
import './ch07/reading.css';
import './ch07/twinSlots.css';
import '../components/ch07/S2CavitySimulator.css';
import { TradeoffTable, TradeoffRow } from '../components/ch07/TradeoffTable.tsx';
import { ChapterHeroStage } from '../components/hero3d/ChapterHeroStage.tsx';
import { S1PatchDesigner as RawS1PatchDesigner, S1State } from '../components/ch07/S1PatchDesigner.tsx';
import { S2CavitySimulator as RawS2CavitySimulator, S2State } from '../components/ch07/S2CavitySimulator.tsx';
import { S3FeedTuner as RawS3FeedTuner, S3State } from '../components/ch07/S3FeedTuner.tsx';
import { S4QBudgetBench as RawS4QBudgetBench, S4State } from '../components/ch07/S4QBudgetBench.tsx';
import { S5CircularPolTuner as RawS5CircularPolTuner, S5State } from '../components/ch07/S5CircularPolTuner.tsx';
import { S6BroadbandCoupled as RawS6BroadbandCoupled, S6State } from '../components/ch07/S6BroadbandCoupled.tsx';
import { S7TerminalFrontier as RawS7TerminalFrontier, S7State, initialTerminal } from '../components/ch07/S7TerminalFrontier.tsx';
import { S7SlotWaveguide as RawS8SlotWaveguide, S7SlotState } from '../components/ch06/S7SlotWaveguide.tsx';
import { Ch07Workshop as RawCh07Workshop } from '../components/ch07/Ch07Workshop.tsx';
import { Ch07KnowledgeGraph as RawCh07KnowledgeGraph } from '../components/ch07/Ch07KnowledgeGraph.tsx';
import { MathProse } from '../components/RichText.tsx';
import { EngineeringCaseCard } from '../components/EngineeringCaseCard.tsx';
import { ENGINEERING_CASES } from '../data/engineeringCasesData.ts';

const S1PatchDesigner = memo(RawS1PatchDesigner);
const S2CavitySimulator = memo(RawS2CavitySimulator);
const S3FeedTuner = memo(RawS3FeedTuner);
const S4QBudgetBench = memo(RawS4QBudgetBench);
const S5CircularPolTuner = memo(RawS5CircularPolTuner);
const S6BroadbandCoupled = memo(RawS6BroadbandCoupled);
const S7TerminalFrontier = memo(RawS7TerminalFrontier);
const S8SlotWaveguide = memo(RawS8SlotWaveguide);
const Ch07Workshop = memo(RawCh07Workshop);
const Ch07KnowledgeGraph = memo(RawCh07KnowledgeGraph);

const STORAGE_KEY = 'em_ch07_progress_v1';

interface SavedProgress {
  completedChecks: string[];
  passedDerivs: string[];
  passedGates: string[];
  challengeScores: Record<string, number>;
}

function loadProgress(): SavedProgress {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<SavedProgress>;
      return {
        completedChecks: Array.isArray(parsed.completedChecks) ? parsed.completedChecks : [],
        passedDerivs: Array.isArray(parsed.passedDerivs) ? parsed.passedDerivs : [],
        passedGates: Array.isArray(parsed.passedGates) ? parsed.passedGates : [],
        challengeScores:
          parsed.challengeScores && typeof parsed.challengeScores === 'object'
            ? parsed.challengeScores
            : {},
      };
    }
  } catch {
    // ignore storage errors
  }
  return { completedChecks: [], passedDerivs: [], passedGates: [], challengeScores: {} };
}

interface Chapter07Props {
  theme: 'light' | 'dark';
  onToggleTheme: () => void;
  onSelectChapter: (ch: 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | 11 | 12) => void;
}

const CP_TRADEOFF_ROWS: TradeoffRow[] = [
  {
    method: '单馈微扰切角贴片',
    bandwidth: '↓ AR 带宽极窄 (≈ 0.35/Q)',
    efficiency: '→ 基本不变',
    complexity: '↓ 最简（单馈点）',
    note: '对切角面积误差高度敏感',
  },
  {
    method: '单馈近方形微扰贴片',
    bandwidth: '↓ AR 带宽极窄 (≈ 0.35/Q)',
    efficiency: '→ 基本不变',
    complexity: '↓ 低（矩形外轮廓）',
    note: '长宽比 L/W = 1 + 1/Q',
  },
  {
    method: '双馈 90° 混合电桥',
    bandwidth: '↑↑ AR 带宽接近阻抗带宽',
    efficiency: '↓ 略降（电桥插损）',
    complexity: '↑ 高（需 90° 电桥与匹配负载）',
    note: '公差宽容度显著提高',
  },
  {
    method: '顺序旋转 2×2 子阵',
    bandwidth: '↑↑ AR 带宽可达 10%+',
    efficiency: '→ 较高（交叉极化互消）',
    complexity: '↑↑ 最高（4 单元馈网）',
    note: '常用于卫星通信宽带阵',
  },
];

const MINI_TRADEOFF_ROWS: TradeoffRow[] = [
  {
    method: '高介电基片（εr ↑）',
    bandwidth: '↓↓ Q_rad 剧增、带宽锐减',
    efficiency: '↓ 表面波与介质损耗抬头',
    complexity: '↓ 低（单层直缩）',
    note: 'εr=20 时边长缩至 0.47×',
  },
  {
    method: '中线短路壁（λ/4 贴片）',
    bandwidth: '↓ 单辐射缝，Q 升高',
    efficiency: '→ 中等（增益略降）',
    complexity: '→ 中（一排接地过孔）',
    note: '沿电压零线砍掉一半',
  },
  {
    method: '短路脚 + 折弯（PIFA / IFA）',
    bandwidth: '↓ 受净空区 Chu 极限严格制约',
    efficiency: '→ 依赖整块主板地板',
    complexity: '→ 中（立体支架 / 净空）',
    note: '经验式精度约 ±15%',
  },
  {
    method: '贴片开槽 / 曲流蜿蜒',
    bandwidth: '↓ 带宽收窄、交叉极化升',
    efficiency: '↓ 铜损略升',
    complexity: '↓ 低（单层蚀刻）',
    note: '拉长等效电流路径',
  },
];

export function Chapter07({ theme, onToggleTheme, onSelectChapter }: Chapter07Props) {
  const [activeSec, setActiveSec] = useState<string>('7.0');
  const [visitedSecs, setVisitedSecs] = useState<Set<string>>(() => new Set(['7.0']));
  const [kernelOpen, setKernelOpen] = useState(false);
  const [progress, setProgress] = useState<SavedProgress>(loadProgress);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(progress));
    } catch {
      // ignore
    }
  }, [progress]);

  const book=useDesign();
  const b=book.current;
  const [g1Revealed, setG1Revealed] = useState(false);
  const [s1,setS1,t1]=useTrial(book.trials.S1,b);
  const [s2,setS2,t2]=useTrial(book.trials.S2,b);
  const [s3,setS3,t3]=useTrial(book.trials.S3,b);
  const [s4,updateS4,t4]=useTrial(book.trials.S4,b);
  const [s5,setS5,t5]=useTrial(book.trials.S5,b);
  const [s6,setS6,t6]=useTrial(book.trials.S6,b);
  const setS4=(value:S4State|((v:S4State)=>S4State))=>updateS4(prev=>{
    const v=typeof value==='function'?value(prev):value;
    return v.epsR===prev.epsR&&v.hMm===prev.hMm&&v.f0Ghz===prev.f0Ghz?v:{...v,WMm:undefined,LMm:undefined};
  });
  const blank=useMemo(()=>onBlank(t1.base,s1),[t1.base,s1]);
  const budget=useMemo(()=>fromBudget(t4.base,s4),[t4.base,s4]);
  const base6=analyzePatch(t6.base.WMm,t6.base.LMm,t6.base.epsR,t6.base.hMm);
  const [s7, setS7] = useState<S7State>(()=>b.terminal?{...b.terminal,bits:b.terminal.bits||Infinity}:initialTerminal);
  const [s8, setS8] = useState<S7SlotState>(()=>b.guide??{freqGhz:10,f0Ghz:10,nSlots:16,taper:'uniform'});
  const handleS8Change = useCallback((p: Partial<S7SlotState>) => setS8((prev) => ({ ...prev, ...p })), []);
  const s8SlotSnap = useMemo(
    () => (kernelOpen ? analyzeSlotWaveguide(22.86, s8.freqGhz, s8.f0Ghz, s8.nSlots, s8.taper,s8) : null),
    [kernelOpen, s8],
  );

  // ---------------- Gate Status (G1, G2, G3) ----------------
  const markGatePassed = useCallback((gateId: 'G1' | 'G2' | 'G3') => {
    setProgress((prev) =>
      prev.passedGates.includes(gateId)
        ? prev
        : { ...prev, passedGates: [...prev.passedGates, gateId] },
    );
  }, []);

  const s3Live = useMemo(()=>feedResponse(s3),[s3]);
  // G3 live check: S5 axial ratio at f0 <= 1 dB
  const s5LiveAr = useMemo(
    () =>
      cpAxialRatio({
        fNorm: 1.0,
        Q: s5.Q,
        splitFrac: s5.splitPct / 100,
        imbalanceDb: s5.imbalanceDb, sense:s5.sense, feedScheme:s5.feedScheme,
      }),
    [s5],
  );

  useEffect(() => {
    if (s3Live.sw.s11MinDb <= -20) markGatePassed('G2');
  }, [s3Live.sw.s11MinDb, markGatePassed]);

  useEffect(() => {
    if (s5.feedScheme === 'single' && s5LiveAr.arDb <= 1.0) markGatePassed('G3');
  }, [s5.feedScheme, s5LiveAr.arDb, markGatePassed]);

  const g1Passed = progress.passedGates.includes('G1');
  const g2Passed = progress.passedGates.includes('G2');
  const g3Passed = progress.passedGates.includes('G3');

  // ---------------- Section IntersectionObserver ----------------
  useEffect(() => {
    const ids = CH07_SECTIONS.map((s) => s.id);
    const els = ids
      .map((id) => document.getElementById(id))
      .filter((el): el is HTMLElement => el !== null);
    if (els.length === 0) return;

    const io = new IntersectionObserver(
      (entries) => {
        const visible = entries
          .filter((e) => e.isIntersecting)
          .sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top);
        if (visible.length > 0) {
          const secId = CH07_SECTIONS.find(s => s.id === visible[0].target.id)?.num;
          if (!secId) return;
          setActiveSec(secId);
          setVisitedSecs((prev) => {
            if (prev.has(secId)) return prev;
            const next = new Set(prev);
            next.add(secId);
            return next;
          });
        }
      },
      { rootMargin: '-18% 0px -65% 0px', threshold: 0 },
    );

    els.forEach((el) => io.observe(el));
    return () => io.disconnect();
  }, []);

  // ---------------- Cross-component Sandbox Sync ----------------
  const handleSyncSandbox = useCallback((sandboxId: string, preset: Record<string, unknown>, shouldScroll = true) => {
    if (sandboxId === 'S1') {
      setS1((prev) => {
        const next = { ...prev, ...(preset as Partial<S1State>) };
        if (typeof preset.substrateId === 'string') {
          const sub = SUBSTRATES.find((x) => x.id === preset.substrateId);
          if (sub) {
            next.epsR = sub.epsR;
            if (preset.hMm === undefined) next.hMm = sub.defaultHMm;
          }
        }
        return next;
      });
      if (shouldScroll) scrollToEl('sb-S1');
      return;
    }
    if (sandboxId === 'S2') {
      setS2((prev) => ({ ...prev, ...(preset as Partial<S2State>) }));
      if (shouldScroll) scrollToEl('sb-S2');
      return;
    }
    if (sandboxId === 'S3') {
      setS3((prev) => ({ ...prev, ...('f0Ghz' in preset||'epsR' in preset||'hMm' in preset?{WMm:undefined,LMm:undefined}:{}), ...(preset as Partial<S3State>) }));
      if (shouldScroll) scrollToEl('sb-S3');
      return;
    }
    if (sandboxId === 'S4') {
      setS4((prev) => {
        const next = { ...prev, ...(preset as Partial<S4State>) };
        if (typeof preset.substrateId === 'string') {
          const sub = SUBSTRATES.find((x) => x.id === preset.substrateId);
          if (sub) {
            next.epsR = sub.epsR;
            next.tand = sub.tand;
            if (preset.hMm === undefined) next.hMm = sub.defaultHMm;
          }
        }
        return next;
      });
      if (shouldScroll) scrollToEl('sb-S4');
      return;
    }
    if (sandboxId === 'S5') {
      setS5((prev) => ({ ...prev, ...(preset as Partial<S5State>) }));
      if (shouldScroll) scrollToEl('sb-S5');
      return;
    }
    if (sandboxId === 'S6') {
      setS6((prev) => ({ ...prev, ...(preset as Partial<S6State>) }));
      if (shouldScroll) scrollToEl('sb-S6');
      return;
    }
    if (sandboxId === 'S7') {
      setS7((prev) => ({ ...prev, ...(preset as Partial<S7State>) }));
      if (shouldScroll) scrollToEl('sb-S7');
      return;
    }
    if (sandboxId === 'S8') {
      setS8((prev) => ({ ...prev, mode:"array",staggered:true,spacingRatio:0.5,offsetMm:4, ...(preset as Partial<S7SlotState>) }));
      if (shouldScroll) scrollToEl('sb-S8');
    }
  }, [setS1,setS2,setS3,setS4,setS5,setS6]);

  const handleCompleteCheck = useCallback((id: string, ok: boolean) => {
    if (!ok) return;
    setProgress((prev) =>
      prev.completedChecks.includes(id)
        ? prev
        : { ...prev, completedChecks: [...prev.completedChecks, id] },
    );
  }, []);

  const handlePassDeriv = useCallback((derivId: string) => {
    setProgress((prev) =>
      prev.passedDerivs.includes(derivId)
        ? prev
        : { ...prev, passedDerivs: [...prev.passedDerivs, derivId] },
    );
  }, []);

  const handleChallengeScore = useCallback((id: 'C1' | 'C2' | 'C3' | 'C4', score: number) => {
    setProgress((prev) => ({
      ...prev,
      challengeScores: {
        ...prev.challengeScores,
        [id]: Math.max(prev.challengeScores[id] ?? 0, score),
      },
    }));
  }, []);

  const completedMap = useMemo<Record<string, boolean>>(() => {
    const m: Record<string, boolean> = {};
    for (const id of progress.completedChecks) m[id] = true;
    return m;
  }, [progress.completedChecks]);

  const masteredSections = useMemo<Record<string, boolean>>(() => {
    const out: Record<string, boolean> = {};
    const bySec = new Map<string, string[]>();
    for (const mc of CH07_MICRO_CHECKS) {
      const list = bySec.get(mc.section) ?? [];
      list.push(mc.id);
      bySec.set(mc.section, list);
    }
    for (const [sec, ids] of bySec.entries()) {
      if (ids.every((id) => Boolean(completedMap[id]))) out[sec] = true;
    }
    if (g1Passed) out['7.2'] = true;
    if (g2Passed) out['7.4'] = true;
    if (g3Passed) out['7.5'] = true;
    return out;
  }, [completedMap, g1Passed, g2Passed, g3Passed]);

  const activeSecMeta = CH07_SECTIONS.find((s) => s.num === activeSec) ?? CH07_SECTIONS[0];
  const activeLine: Ch07MainlineKey = activeSecMeta.mainline ?? 'radiate';

  const s1DesignSnap=useMemo(()=>analyzePatch(blank.WMm,blank.LMm,blank.epsR,blank.hMm),[blank]);
  const patchGate = patchExercise(s1, g1Revealed, s1DesignSnap.f0Ghz);
  useEffect(() => {
    if (patchGate.passed) markGatePassed('G1');
  }, [patchGate.passed, markGatePassed]);
  const s4QSnap=useMemo(()=>feedResponse(budget).q,[budget]);
  const s7AipSnap = useMemo(
    () => aipArrayAnalysis({ fGhz: s7.aipBandGhz, nPerSide: s7.aipN, scanDeg: s7.aipScanDeg }),
    [s7.aipBandGhz, s7.aipN, s7.aipScanDeg],
  );

  return (
    <MathProse>
    <div id="top" className="chapter-seven">
      {/* ---------- Sticky Topbar ---------- */}
      <header className="topbar">
        <a
          href="#top"
          className="book"
          style={{ textDecoration: 'none' }}
          onClick={(e) => {
            e.preventDefault();
            window.scrollTo({ top: 0, behavior: 'smooth' });
          }}
        >
          <b>天线与电波传播</b>
        </a>

        <ChapterNavControl currentChapter={7} />

        <span className="where num">
          {activeSecMeta.num} {activeSecMeta.shortTitle}
        </span>
        <span className="sp" />

        <nav className="lines" aria-label="第 7 章三条主线">
          <span className={activeLine === 'radiate' ? 'on' : ''} data-l="radiate">
            <i />
            辐射
          </span>
          <span className={activeLine === 'tune' ? 'on' : ''} data-l="tune">
            <i />
            调谐
          </span>
          <span className={activeLine === 'tradeoff' ? 'on' : ''} data-l="tradeoff">
            <i />
            突破
          </span>
        </nav>

        <div className="capsule" title="迁移练习与随堂自测完成进度">
          <b>进度</b>
          练习 {progress.passedGates.length}/3 · 自测 {progress.completedChecks.length}/{CH07_MICRO_CHECKS.length}
        </div>

        <button
          type="button"
          className="ibtn sm"
          onClick={() => setKernelOpen(true)}
          title="查看底层平面天线计算引擎与标准数值基准实时核验"
        >
          <Cpu size={13} />
          基准校验
        </button>

        <button
          type="button"
          className="ibtn sq"
          aria-label={theme === 'light' ? '切换到深色模式' : '切换到浅色纸面模式'}
          title={theme === 'light' ? '深色模式' : '浅色纸面模式'}
          onClick={onToggleTheme}
        >
          {theme === 'light' ? <Moon size={14} /> : <Sun size={14} />}
        </button>
      </header>

      {/* ---------- Left Causal-Chain Tick Rail ---------- */}
      <nav className="rail" aria-label="第 7 章因果导轨">
        {CH07_SECTIONS.map((s) => {
          const isOn = activeSec === s.num;
          const isDone = visitedSecs.has(s.num) && !isOn;
          return (
            <a
              key={s.id}
              href={`#${s.id}`}
              data-l={s.mainline ?? 'radiate'}
              className={`${isOn ? 'on' : ''}${isDone ? ' done' : ''}`}
              onClick={(e) => {
                e.preventDefault();
                scrollToEl(s.id);
              }}
            >
              <i />
              <span>
                {s.num} {s.shortTitle}
              </span>
            </a>
          );
        })}
      </nav>

      {/* ---------- S0 Full-Bleed Hero ---------- */}
      <div id="sec-hero">
        <section className="hero-ch01" aria-label="第 7 章开篇 · 微带贴片的结构与辐射">
          <div className="hero-ch01-inner">
            <ChapterOpening chapter={7} />
            <ChapterHeroStage stageId="ch07" />
          </div>
        </section>
      </div>

      {/* ---------- Main Textbook Sections ---------- */}
      <main>
        {/* ================= 7.0 从矩形口径到窄缝 ================= */}
        <section className="sec" id="sec-7.0">
          <h2><span className="p7-n">7.0</span> 从矩形口径到窄缝</h2>
          <p className="prose">接着 6.8 的问题，先保留长边和口面场强，只把短边从 2λ 缩到 1λ。在短边所在的切面上，原来第一个零点离正前方 30°。压窄开口后，在哪儿还能找到它？</p>
          <NarrowAperture />
          <p className="prose">第一个零点从方向余弦 0.5 退到 1。波束展宽了，正前方的场幅却随开口面积减半，功率密度降到四分之一。继续压成窄缝，只要知道缝里的切向电场，仍能用口径等效法。真正的新问题是<strong>谁在缝里建立电场</strong>。先看金属壁上切出来的缝，再找一块完整铜片上看不见的两条缝。</p>
          <p className="prose">本章要把一块贴片装进 40 mm 见方的无线模块。先用 2.45 GHz 练习，最后带着自己的设计检查整个 Wi-Fi 频段。手机边框上的断口也会出现，届时再判断它与波导开缝有什么区别。</p>
          <TerminalMap />
          <ChapterQuestionMap chapter={7} practiced={masteredSections} />
        </section>
        <section className="sec" id="sec-7.1">
          <h2><span className="p7-n">7.1</span> 金属壁上开一道缝，开在哪里才有用？</h2>
          <p className="prose">看实物上的长缝。它们沿着波导排成一列，中心却轮流偏向两侧。先别急着找间距，猜猜每条缝向外辐射的电场沿哪一个方向。</p>
          {/* 实物与应用场景图版：图 7.A / 图 7.B WR-90 波导宽边纵缝阵 */}
          <div className="wide" style={{ marginTop: 20 }}>
            <AntennaShowcasePlate antennaId="slotted-waveguide" />
          </div>
          <TurnReceiver />
          <p className="prose">竖直振子的电流沿杆流动。竖直窄缝的两条长边之间出现电压时，电场却横跨缝宽。在理想导体平面上方，用第六章的镜像等效写成 <Formula tex="\mathbf M_s=-2\hat{\mathbf n}\times\mathbf E_t" />，磁流沿缝延伸。这里的磁流是用来重建外部场的等效源。</p>
          <p className="prose">用第三章的极化投影就能解释刚才的读数。接收振子从竖直转过 <Formula tex="\alpha"/>，两次接收功率分别按 <Formula tex="\cos^2\alpha"/> 和 <Formula tex="\sin^2\alpha"/> 变化。对于无限薄、无限大的理想导电屏及两侧相同的均匀介质，互补结构还有 <Formula tex="Z_{\rm slot} Z_{\rm dip}=\eta^2/4"/>。取自由空间中已调谐的振子电阻 73 Ω，互补缝约为 486 Ω。实际波导上的槽不能直接套用这个阻抗。</p>
          <details className="p7-notes"><summary>对照半波振子与互补缝隙的场和阻抗</summary>
          {/* Editorial SVG: Electric Dipole (J) <-> Babinet Complementary Slot (Ms) */}
          <div className="sb" style={{ margin: '18px 0' }}>
            <div className="sb-head">
              <span className="sb-id">电磁对偶</span>
              <span className="sb-title">巴比涅—布克互补原理：电流元（半波振子 J）⇄ 磁流元（导电屏半波窄缝 M_s）</span>
              <span className="sp" />
              <span className="model-badge schematic">示意 · 电磁对偶</span>
            </div>
            <div style={{ padding: 14 }}>
              <svg
                viewBox="0 0 720 190"
                style={{
                  width: '100%',
                  height: 'auto',
                  display: 'block',
                  background: 'var(--c-sunk)',
                  borderRadius: 6,
                  border: '1px solid var(--c-rule)',
                }}
                role="img"
                aria-label="巴比涅互补原理示意图：左侧为竖直半波金属偶极子电流元，右侧为金属导电屏上竖直半波窄缝磁流元，二者极化正交且阻抗之积等于自由空间波阻抗平方的四分之一"
              >
                <defs>
                  <marker id="arr-slot-j" viewBox="0 0 10 10" refX="7" refY="5" markerWidth="5.5" markerHeight="5.5" orient="auto">
                    <path d="M 0 1.5 L 8.5 5 L 0 8.5 z" fill="var(--c-current)" />
                  </marker>
                  <marker id="arr-slot-m" viewBox="0 0 10 10" refX="7" refY="5" markerWidth="5.5" markerHeight="5.5" orient="auto">
                    <path d="M 0 1.5 L 8.5 5 L 0 8.5 z" fill="var(--c-beam)" />
                  </marker>
                  <marker id="arr-slot-e" viewBox="0 0 10 10" refX="7" refY="5" markerWidth="5" markerHeight="5" orient="auto">
                    <path d="M 0 1.5 L 8.5 5 L 0 8.5 z" fill="var(--c-efield)" />
                  </marker>
                </defs>

                {/* Left panel: Half-wave Dipole (Electric Current J) */}
                <g transform="translate(24, 16)">
                  <rect x={0} y={0} width={270} height={158} rx={6} fill="var(--c-panel)" stroke="var(--c-rule)" />
                  <text x={135} y={20} textAnchor="middle" fontSize={12} fill="var(--c-ink)" fontWeight={600}>
                    ① 电流元代表：半波对称振子（Ch 4）
                  </text>
                  {/* Vertical dipole arms */}
                  <rect x={129} y={36} width={12} height={42} rx={2} fill="var(--c-geom)" stroke="var(--c-ink)" strokeWidth={1.1} />
                  <rect x={129} y={84} width={12} height={42} rx={2} fill="var(--c-geom)" stroke="var(--c-ink)" strokeWidth={1.1} />
                  {/* Feed gap */}
                  <circle cx={135} cy={81} r={3} fill="var(--c-amp)" />
                  {/* Current J arrows */}
                  <line x1={116} y1={118} x2={116} y2={44} stroke="var(--c-current)" strokeWidth={2.2} markerEnd="url(#arr-slot-j)" />
                  <text x={106} y={84} textAnchor="end" fontSize={11} fill="var(--c-current)" fontFamily="var(--f-mono)" fontWeight={600}>
                    电流 J
                  </text>
                  {/* Vertical E polarization arrow */}
                  <line x1={164} y1={110} x2={164} y2={52} stroke="var(--c-efield)" strokeWidth={2} strokeDasharray="3 2" markerEnd="url(#arr-slot-e)" />
                  <text x={172} y={76} fontSize={10.5} fill="var(--c-efield)" fontFamily="var(--f-mono)">
                    E 竖直极化
                  </text>
                  <text x={172} y={92} fontSize={10.5} fill="var(--c-ink2)" fontFamily="var(--f-mono)">
                    H 水平环绕
                  </text>
                  <text x={135} y={146} textAnchor="middle" fontSize={11} fill="var(--c-ink2)" fontFamily="var(--f-mono)">
                    L = λ/2 · Z_d ≈ 73.08 Ω
                  </text>
                </g>

                {/* Center duality badge */}
                <g transform="translate(302, 54)">
                  <rect x={4} y={10} width={108} height={62} rx={6} fill="color-mix(in srgb, var(--c-beam) 10%, var(--c-panel))" stroke="var(--c-beam)" strokeWidth={1.2} />
                  <text x={58} y={31} textAnchor="middle" fontSize={11.5} fill="var(--c-beam)" fontWeight={600}>
                    巴比涅对偶
                  </text>
                  <text x={58} y={48} textAnchor="middle" fontSize={10.5} fill="var(--c-ink)" fontFamily="var(--f-mono)">
                    E ⇄ H 互换
                  </text>
                  <text x={58} y={64} textAnchor="middle" fontSize={10.5} fill="var(--c-ink2)" fontFamily="var(--f-mono)">
                    Z_s·Z_d = η₀²/4
                  </text>
                </g>

                {/* Right panel: Complementary Half-wave Slot (Magnetic Current Ms) */}
                <g transform="translate(426, 16)">
                  <rect x={0} y={0} width={270} height={158} rx={6} fill="var(--c-panel)" stroke="var(--c-rule)" />
                  <text x={135} y={20} textAnchor="middle" fontSize={12} fill="var(--c-ink)" fontWeight={600}>
                    ② 磁流元代表：导电屏半波窄缝（Ch 7）
                  </text>
                  {/* Metal conducting sheet */}
                  <rect x={54} y={32} width={162} height={98} rx={3} fill="color-mix(in srgb, var(--c-geom) 24%, var(--c-sunk))" stroke="var(--c-ink)" strokeWidth={1.2} />
                  {/* Cut-out slot */}
                  <rect x={129} y={38} width={12} height={86} rx={2} fill="var(--c-panel)" stroke="var(--c-beam)" strokeWidth={1.5} />
                  {/* Transverse aperture E_a arrows across slot */}
                  {[54, 70, 86, 102].map((y) => (
                    <line key={y} x1={129} y1={y} x2={141} y2={y} stroke="var(--c-efield)" strokeWidth={1.5} markerEnd="url(#arr-slot-e)" />
                  ))}
                  {/* Magnetic current M_s arrow along slot */}
                  <line x1={115} y1={118} x2={115} y2={44} stroke="var(--c-beam)" strokeWidth={2.2} markerEnd="url(#arr-slot-m)" />
                  <text x={106} y={84} textAnchor="end" fontSize={11} fill="var(--c-beam)" fontFamily="var(--f-mono)" fontWeight={600}>
                    磁流 M_s
                  </text>
                  {/* Horizontal E polarization indicator */}
                  <line x1={154} y1={72} x2={206} y2={72} stroke="var(--c-efield)" strokeWidth={2} strokeDasharray="3 2" markerEnd="url(#arr-slot-e)" />
                  <text x={156} y={64} fontSize={10.5} fill="var(--c-efield)" fontFamily="var(--f-mono)">
                    E 水平极化
                  </text>
                  <text x={156} y={92} fontSize={10.5} fill="var(--c-ink2)" fontFamily="var(--f-mono)">
                    正交 90°!
                  </text>
                  <text x={135} y={146} textAnchor="middle" fontSize={11} fill="var(--c-ink2)" fontFamily="var(--f-mono)">
                    L = λ/2 · Z_slot ≈ 485.5 Ω
                  </text>
                </g>
              </svg>
            </div>
          </div>
          </details>
          <details className="p7-notes"><summary>换一个振子阻抗，互补缝的阻抗会怎样变？</summary><InquiryLesson id="7.1" /></details>
          <h3>现在把缝移到波导宽壁上</h3>
          <p className="prose">想象把金属壁上的电流画成许多细线。沿着电流切开，电流仍能顺着缝走。横着切断，电荷在两岸积累，才容易建立跨缝电场。在矩形波导 <Formula tex="\mathrm{TE}_{10}"/> 模下，以宽壁中线为 <Formula tex="x=0"/>，跨过纵缝的电流分量正比于 <Formula tex="\sin(\pi x/a)"/>。因此中线是零点，换到另一侧还会反号。</p>
          <p className="prose">沿波导走 <Formula tex="\lambda_g/2"/>，导波的相位落后 180°。将下一条缝移到另一侧，又翻一次符号。回到第五章的二元阵，在正前方，两份辐射恰好同相。换频后，金属上的间距不变，导波波长却变了。</p>
          <DerivationNotes id="D1">
          <DerivationTheater
            spec={CH07_DERIVATIONS.D1}
            onCheckpointPass={() => handlePassDeriv('D1')}
            onSyncSandbox={handleSyncSandbox}
          />
          </DerivationNotes>
          <p className="prose">按「复位」，把单缝从 +4 mm 拖到中线，再移到 −4 mm。场激励和电导因子，谁变了号？回到 +4 mm，切到「双缝」，在 10 GHz 下从同侧改成交错。两支小箭头何时同向？再读右侧的合场百分数。</p>
          {/* WR-90 Slot Waveguide Interactive Simulator */}
          <div className="wide" style={{ marginTop: 18 }}>
            <S8SlotWaveguide sandboxId="S8" badgeLabel="S8 · 缝隙阵" state={s8} onChange={handleS8Change} />
          </div>
          <p className="prose">保持 10 GHz 和交错，切到「整阵」。复位后先读「均匀分布」的副瓣和半功率宽度。若要求 10 GHz 时第一副瓣低于 −18 dB，16 条缝该怎样分配激励？再点「余弦锥削」，第一副瓣从约 −13.1 dB 降到 −20.7 dB，半功率波束宽度也从 4.8° 增到 5.7°。</p>
        <TransferCheck ask="再要求主瓣偏离正前方不超过 3°。保持缝距 19.85 mm，换到 9 GHz 和 11 GHz，哪一个还能通过？" correct={2} answers={[
          ['只有 9 GHz', '调到 9 GHz。导波波长变长，相邻两缝之间的相移不足半周，峰值偏到约 −8.9°。'],
          ['只有 11 GHz', '11 GHz 的峰值偏到约 +6.7°。比低频端更靠近正前方，仍超过 3°。'],
          ['两端都超限', '从 9 到 11 GHz，峰值从约 −8.9° 经 0° 移到 +6.7°。切回均匀分布，幅度加权也补不回相位差。'],
        ]}/>
        <details className="p7-notes"><summary>工程选型 · 另外两种切缝方法与波导终端</summary>          {/* Engineering Comparison Table: 3 Waveguide Slot Types */}
          <div className="card" style={{ margin: '16px 0 20px' }}>
            <div className="card-h">
              <span className="tag">开缝选位法则</span>
              <span>矩形波导 <Formula tex="\mathrm{TE}_{10}" /> 模三种经典缝隙构型对比</span>
            </div>
            <div className="card-b" style={{ overflowX: 'auto' }}>
              <table className="cmp">
                <thead>
                  <tr>
                    <th>波导缝隙类型</th>
                    <th>截断的壁电流分量</th>
                    <th>等效电路与耦合调节</th>
                    <th>辐射极化与交叉极化</th>
                    <th>典型工程场景</th>
                  </tr>
                </thead>
                <tbody>
                  <tr>
                    <td><strong>宽边偏置纵缝（最常用）</strong></td>
                    <td>截断宽壁横向电流 <Formula tex="J_x \propto \sin(\pi x/a)" /></td>
                    <td>并联电导 <Formula tex="g_n \propto \sin^2(\pi x_n/a)" />，靠偏心距 <Formula tex="|x_n|" /> 精确调幅</td>
                    <td>高纯度垂直于波导轴线的线极化，交叉极化极低</td>
                    <td>船用 X 波段旋转导航雷达、卫星通信阵列</td>
                  </tr>
                  <tr>
                    <td><strong>宽边中心斜缝</strong></td>
                    <td>位于中轴线、以倾角 <Formula tex="\theta_t" /> 截断纵向电流 <Formula tex="J_z" /></td>
                    <td>串联电阻 <Formula tex="r_n \propto \sin^2\theta_t" />，靠旋转倾角 <Formula tex="\pm\theta_t" /> 调幅反相</td>
                    <td>平行于波导轴线的线极化，但倾斜角会引入明显交叉极化</td>
                    <td>需要沿轴向极化的紧凑一维缝隙线阵</td>
                  </tr>
                  <tr>
                    <td><strong>窄边斜缝</strong></td>
                    <td>截断窄壁竖直电流 <Formula tex="J_y" />（需适当切入宽边保谐振长）</td>
                    <td>并联电导 <Formula tex="g_n \propto \sin^2\theta_t" />，相邻缝以 <Formula tex="\pm\theta_t" /> 交替倾斜</td>
                    <td>极化沿波导轴向，易产生倾斜角引起的副瓣与交叉极化</td>
                    <td>低风阻细长线阵、早期船用雷达扁条阵</td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>
          <p className="prose">谐振驻波阵常在末缝外约 <Formula tex="\lambda_g/4"/> 处短路，把腹点放在缝上。行波阵可在末端接匹配负载，代价是剩余功率被吸收。实验的扫频采用行波相位模型，给定幅度加权。实物的偏置与电导还需按缝长、壁厚和互耦校准。</p>
          </details>
          <ReferenceLink book={book} kind="guide" value={s8} load={()=>b.guide&&setS8(b.guide)}/>
          <div style={{ marginTop: 16 }}>
            <MisconceptionCard
              item={CH07_MISCONCEPTIONS.find((m) => m.id === 'M10')!}
              onTryPreset={handleSyncSandbox}
            />
          </div>

          <MicroCheckGroup
            section="7.1"
            checks={CH07_MICRO_CHECKS.filter((c) => c.section === '7.1')}
            completedIds={completedMap}
            onComplete={handleCompleteCheck}
          />
          <p className="prose p7-next">这一次靠交换偏置方向补偿了相位。下一块铜片上连一个孔都没有，能从哪里找到两次反向？</p>
        </section>
        <section className="sec" id="sec-7.2">
          <h2><span className="p7-n">7.2</span> 完整的铜片上，两条辐射缝藏在哪里？</h2>
          <p className="prose">把一张铜箔贴在有接地面的电路板上。没有波导，也没有刻缝。假如它能像刚才的双缝那样辐射，你会把两条缝画在哪里？</p>
          <PhysicalPatch board={blank} />
          <p className="prose">让贴片在长度方向上两端开路。电流不能越过端点，电荷却可以在两头积聚。最低阶的长度驻波正好容下半个波长，电压从一个波腹经过零点，走到另一个反号的波腹。取地板向上为 <Formula tex="+z"/>，在主模 <Formula tex="\mathrm{TM}_{10}"/> 下，<Formula tex="E_z(x,t)\approx E_0\cos(\pi x/L)\cos\omega t"/>。暂停在同一时刻，左端朝上，右端朝下。</p>
          <div className="wide p7-main" id="p7-dual"><TwinSlots WMm={blank.WMm} LMm={blank.LMm} hMm={blank.hMm} epsR={blank.epsR} fGhz={s1DesignSnap.f0Ghz} /></div>
          <h3>把刚才的两个动作写在同一行</h3>
          <p className="prose">在右端，除了电场，<strong>指向腔外的法向也反了</strong>。以同一组坐标比较，令 <Formula tex="\hat{\mathbf n}_R=-\hat{\mathbf n}_L"/>，<Formula tex="\mathbf E_{t,R}=-\mathbf E_{t,L}"/>，于是</p>
          <div className="p7-equation"><Formula tex="\mathbf M_R=-2(-\hat{\mathbf n}_L)\times(-\mathbf E_{t,L})=\mathbf M_L" /></div>
          <p className="prose">系数 2 包括地板镜像。左端的 <Formula tex="(-\hat x)\times(+\hat z)"/> 与右端的 <Formula tex="(+\hat x)\times(-\hat z)"/> 都指向 <Formula tex="+\hat y"/>，再乘负号，两端磁流就都指向 <Formula tex="-\hat y"/>。过半个周期，两支箭头一起掉头，相对方向不变。</p>
          <p className="prose">这时才能用第五章的二元阵。正上方两路等程、同极化，场幅相加。探针向一侧移动，路程差约为 <Formula tex="L_e\sin\theta"/>，两路就不再处处同相。这里用有效长度估计两缝间距。</p>
          <DerivationNotes id="D3">
          <DerivationTheater
            spec={CH07_DERIVATIONS.D3}
            onCheckpointPass={() => handlePassDeriv('D3')}
            onSyncSandbox={handleSyncSandbox}
          />
          </DerivationNotes>
          <h3>知道了为什么能辐射，要剪多长的铜片？</h3>
          <p className="prose">要让两端反号，需要的是<strong>电长度</strong>达到半波。场一部分在空气里，一部分在介质里，先用有效介电常数估计相速。边缘的场又比铜片两头各多走了 <Formula tex="\Delta L"/>，所以要从半个导波波长里扣掉两段。</p>
          <div className="p7-equation"><Formula tex="L_e=L+2\Delta L\simeq\frac{c}{2 f_r\sqrt{\varepsilon_{\rm eff}}}" /></div>
          <p className="prose">宽度 W 决定每条缝有多长，也影响边缘场和辐射电阻。选「默认 FR-4」，只加长 0.50 mm，记下谐振频率。按「回到计算尺寸」，再只加宽 0.50 mm。哪一次会让谐振点移出 2450 ± 5 MHz？</p>
          <DerivationNotes id="D2">
          <DerivationTheater
            spec={CH07_DERIVATIONS.D2}
            onCheckpointPass={() => handlePassDeriv('D2')}
            onSyncSandbox={handleSyncSandbox}
          />
          </DerivationNotes>
          <details className="p7-notes"><summary>先练一次估算 · 改变有效介电常数，半波长度变多少？</summary><InquiryLesson id="7.2" /></details>
            <S1PatchDesigner
              state={s1}
              onChange={setS1} onProbe={()=>scrollToEl('p7-dual')}
              g1Revealed={g1Revealed} setG1Revealed={setG1Revealed}
            />
          <p className="prose">在 1.6 mm 厚的默认板上，加长让谐振频率降低约 40 MHz，加宽只降低约 1 MHz。若加工时只能把一个方向的尺寸公差收紧，先保住两缝间的长度 L。再看 G1，若忘记扣掉两端的延伸量，实际谐振会偏到目标的哪一侧？宽度还关系到馈电，下一步要单独检查。</p>
        <TransferCheck ask="同批板的谐振点偏低，介质和宽度都不能换。重做掩膜，先试哪一刀？" correct={0} answers={[
          ['略缩短 L', '让两缝靠近一些，容纳半个波长所需的频率就会升高。切到分析模式，把 L 往回调，检查频率。'],
          ['略增加 L', '长度增加，能容下的半波更长，频率会继续降低。再试一次「只加长」。'],
          ['只移动馈点', '移动馈点能改变端口匹配。这里要修正贴片自身的驻波频率，先看有效长度。'],
        ]}/>
        <DesignLink lab="S1" book={book} trial={t1} next={blank} go={['sb-S2','去看四条边']} tip="上方剖面和双缝探针会跟随这里的试调。" />
          <GateCard
            id="G1"
            title="用尺寸反查一次谐振频率"
            task="在 S1 选一个长度试制。保留默认 FR-4 板（εr = 4.4，厚 1.6 mm），在分析模式下调节尺寸。按当前宽度和长度反算的谐振频率须在 2450 ± 10 MHz 内。这是练习容差，实物还要扫频。"
            passed={g1Passed} currentPassed={patchGate.passed}
            statusChips={[
              { label: '2.45 GHz 基准板', ok: patchGate.board },
              { label: '试制后在分析模式调整', ok: patchGate.analyzing },
              { label: `预计谐振 ${(s1DesignSnap.f0Ghz * 1000).toFixed(2)} MHz`, ok: patchGate.analyzing && patchGate.inBand },
            ]}
            hintText="先固定 W = 37.23 mm，频率偏高就加长 L，偏低就缩短。改变宽度后，要重新核对频率。"
            passMessage="在基准宽度 37.23 mm 下，从介质中的有效半波长扣掉两端边缘延伸，长度约为 28.81 mm。换宽度后，有效介电常数和边缘延伸也会变。"
            extraAction={{ label: '回到 S1 试试其他板材', onClick: () => scrollToEl('sb-S1') }}
          />
          <p className="prose">实际产品会把多个贴片串成一列，再把多列排成阵。看下面车载传感器的电路板，先找单个贴片，再找馈线。每片上的两条等效缝与不同贴片之间的阵列间距，分别决定哪一层叠加？</p>
          <AntennaShowcasePlate antennaId="microstrip-patch" />
          <details className="p7-notes"><summary>工程对照 · 波导实缝、贴片等效缝与地板馈电缝</summary>          <div className="card" style={{ margin: '16px 0 20px' }}>
            <div className="card-h">
              <span className="tag">结构比较</span>
              <span>波导缝隙阵（显性单缝阵）vs 微带贴片天线（介质腔等效双缝）</span>
            </div>
            <div className="card-b" style={{ overflowX: 'auto' }}>
              <table className="cmp">
                <thead>
                  <tr>
                    <th>对比维度</th>
                    <th>单缝 / 波导宽边纵缝阵（§7.1）</th>
                    <th>微带贴片天线（§7.2–7.3）</th>
                  </tr>
                </thead>
                <tbody>
                  <tr>
                    <td><strong>磁流元实现形态</strong></td>
                    <td>导电屏或波导壁上实切出的<strong>显性物理缝隙</strong>（单缝与偶极子巴比涅互补）</td>
                    <td>薄介质谐振腔两端边缘场形成的<strong>隐性等效双缝</strong>（两道同相磁流缝组成二元边射阵）</td>
                  </tr>
                  <tr>
                    <td><strong>激励与馈电方式</strong></td>
                    <td>矩形波导 <Formula tex="\mathrm{TE}_{10}" /> 壁电流截断（<Formula tex="g_n \propto \sin^2(\pi x_n/a)" />）或背腔馈电</td>
                    <td>微带线内嵌、同轴探针、邻近耦合，或<strong>地板开缝口径耦合</strong>（§7.4）</td>
                  </tr>
                  <tr>
                    <td><strong>效率、带宽与功率</strong></td>
                    <td>全金属空腔无介质损耗，有导体损耗与接缝损耗</td>
                    <td>薄板的高 <Formula tex="Q" /> 限制带宽，介质损耗又会降低效率。见 7.4 的对照实验。</td>
                  </tr>
                  <tr>
                    <td><strong>典型工程落地</strong></td>
                    <td>远洋船舶 X 波段导航雷达、高速飞行器共形蒙皮</td>
                    <td>车载 77 GHz 串馈防撞雷达、GNSS 陶瓷贴片、5G 毫米波 AiP</td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>
          </details>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))', gap: 12, marginTop: 18 }}>
            <MisconceptionCard
              item={CH07_MISCONCEPTIONS.find((m) => m.id === 'M1')!}
              onTryPreset={handleSyncSandbox}
            />
            <MisconceptionCard
              item={CH07_MISCONCEPTIONS.find((m) => m.id === 'M2')!}
              onTryPreset={handleSyncSandbox}
            />
          </div>

          <MicroCheckGroup
            section="7.2"
            checks={CH07_MICRO_CHECKS.filter((c) => c.section === '7.2')}
            completedIds={completedMap}
            onComplete={handleCompleteCheck}
          />
          <p className="prose p7-next">刚才只取了左右两端。透明侧壁明明围了一圈，另外两条边的场去哪儿了？</p>
        </section>
        <section className="sec" id="sec-7.3">
          <InquiryLesson id="7.3" />
          <p className="prose">把探针沿上边从左推到右。两头读数的绝对值相等，符号却相反。这次探针一直在<strong>同一面墙上</strong>，外法向没有翻转。于是左半边和右半边的磁流正好反向，在正上方积分相消。侧边有场，只是它对这个方向的净贡献为零。</p>
          <p className="prose">一维传输线看不出沿宽度的变化。将贴片和地板近似成电壁，四周开边近似成磁壁，薄腔里两个方向都能形成驻波。用 <Formula tex="m,n"/> 分别数长、宽方向的半波数。换模式时，请同时读出新的谐振频率。</p>
          <DerivationNotes id="D4">
          <DerivationTheater
            spec={CH07_DERIVATIONS.D4}
            onCheckpointPass={() => handlePassDeriv('D4')}
            onSyncSandbox={handleSyncSandbox}
          />
          </DerivationNotes>
          <p className="prose">按「恢复主模」，先取消上边，再取消左端。若合场幅度只剩一半，正上方强度还有一半吗？勾选只改变求和项，腔里的驻波仍在。再恢复主模，换到 TM₂₀，看看左右两端电场的符号。</p>
            <S2CavitySimulator state={s2} onChange={setS2} theme={theme} />
        <p className="prose">接收机在板的正上方，就选能让两端磁流同相的 TM₁₀。TM₂₀ 在自己的谐振点也有很强的边缘场，但两端电场同号、法向相反，恰好在这个方向抵消。</p>
        <TransferCheck ask="回到主模。若计算时只漏掉右端，正上方的功率密度还剩多少？" correct={1} answers={[
          ['二分之一', '少了一半的是相干相加的场幅。功率密度还要取场幅的平方。'],
          ['四分之一', '左右两端原来同相等幅，侧边各自积分为零。只剩一端时，场幅从两份减到一份。'],
          ['仍是原值', '试着取消上边，再恢复并取消右端。上边自身相消，右端在主模中却有一整份贡献。'],
        ]}/>
          <DesignLink lab="S2" book={book} trial={t2} next={onBlank(t2.base,{...book.trials.S1,mode:'analyze',epsR:s2.epsR,hMm:s2.hMm,manualWMm:s2.squareLock?s2.LMm:s2.WMm,manualLMm:s2.LMm})} tip="只采用板形。切换模式和开关边界仅用来观察。" />
          <p className="prose">试着锁定方形。两条边一样长时，沿两个方向的半波可以出现在同一频率，这叫简并。把这个条件留到 7.5，再看怎样让两个正交模轮流达到峰值。</p>
          <div style={{ marginTop: 16 }}>
            <MisconceptionCard
              item={CH07_MISCONCEPTIONS.find((m) => m.id === 'M3')!}
              onTryPreset={handleSyncSandbox}
            />
          </div>

          <MicroCheckGroup
            section="7.3"
            checks={CH07_MICRO_CHECKS.filter((c) => c.section === '7.3')}
            completedIds={completedMap}
            onComplete={handleCompleteCheck}
          />
          <p className="prose p7-next">端点电压最高，直接把 50 Ω 馈线焊在那里，能把功率送进去吗？</p>
        </section>
        <section className="sec" id="sec-7.4">
          <InquiryLesson id="7.4" />
          <p className="prose">同一块板在谐振时有确定的辐射功率。把馈点向内移动，取到的电压按余弦下降。由 <Formula tex="R_{\rm in}=|V|^2/(2P)"/>，用峰值相量和相同的模式归一化，电阻按余弦的平方下降。边缘的高电阻，正好给了我们一个选择馈点的机会。</p>
          <DerivationNotes id="D5">
          <DerivationTheater
            spec={CH07_DERIVATIONS.D5}
            onCheckpointPass={() => handlePassDeriv('D5')}
            onSyncSandbox={handleSyncSandbox}
          />
          </DerivationNotes>
          <p className="prose">上面假设边缘电阻为 200 Ω。现在按「恢复 2.45 GHz 板」，先读探针在距边缘 3.5 mm 处的电阻，再把电阻调到 50 Ω。蓝色目标线穿过反射谷底吗？保持位置，换成内嵌馈电再看。</p>
            <S3FeedTuner
              state={s3}
              onChange={setS3}
              g2Passed={g2Passed}
              onGateG2Pass={() => markGatePassed('G2')}
            />
          <p className="prose">默认板的 50 Ω 电阻点距边缘约 10.69 mm。探针还串入一段感抗，谷底移到约 2.462 GHz，低至 −28.6 dB。在指定的 2.450 GHz，读数只有 −17.4 dB。若要求在目标频点低于 −20 dB，这个馈点仍未达标。保持馈点换内嵌，回到目标线，看去掉探针感抗能否过关。</p>
        <DesignLink lab="S3" book={book} trial={t3} next={fromFeed(t3.base,s3)} tip="探针实验固定铜片尺寸。改变板厚时，谐振频率可能同时改变。" />
          <GateCard
            id="G2"
            title="找到反射谷底不高于 −20 dB 的馈点"
            task="沿贴片移动馈点 x₀，让扫频曲线上最靠近史密斯圆图圆心的一点达到门槛。记下谷底频率和目标频率各自的读数，再看辐射效率是否随之改变。"
            passed={g2Passed} currentPassed={s3Live.sw.s11MinDb <= -20}
            statusChips={[
              { label: `x₀ = ${s3.x0Mm.toFixed(2)} mm`, ok: g2Passed },
              {
                label: `|S₁₁|_min = ${s3Live.sw.s11MinDb.toFixed(1)} dB`,
                ok: s3Live.sw.s11MinDb <= -20,
                warn: s3Live.sw.s11MinDb > -10,
              },
              { label: `η_rad = ${(s3Live.q.etaRad * 100).toFixed(1)}%` },
            ]}
            hintText="在默认板上，把 x₀ 往贴片内部拖到约 10.69 mm（0.371 L）附近，观察 R_in 降到 50 Ω。"
            passMessage="扫频中找到了反射足够小的频点。下一步要检查它离目标有多远，以及进入天线的功率有多少能辐射出去。"
            extraAction={{ label: '回到 S3 切换四种馈电方式', onClick: () => scrollToEl('sb-S3') }}
          />
          <h3>第二块板的谷更宽，信号一定更强吗？</h3>
          <p className="prose">储存在腔内的能量有三条去路。辐射是我们想要的，另外两条是介质发热和导体发热。三者都会加快储能衰减，降低总 Q。只有拆开 <Formula tex="1/Q_t=1/Q_{\rm rad}+1/Q_d+1/Q_c"/>，才知道带宽是怎样换来的。</p>
          <DerivationNotes id="D6">
          <DerivationTheater
            spec={CH07_DERIVATIONS.D6}
            onCheckpointPass={() => handlePassDeriv('D6')}
            onSyncSandbox={handleSyncSandbox}
          />
          </DerivationNotes>
          <p className="prose">按「恢复薄板」，记下 1.6 mm 板的带宽和辐射效率。只把损耗角正切 tanδ 从 0.02 提到 0.04，看看哪一段损耗条变长了。再恢复薄板，改选 3.2 mm 加厚板，这一次尺寸也按 2.45 GHz 重新计算。</p>
          <S4QBudgetBench state={s4} onChange={setS4}/>
          <TransferCheck ask="先按谐振处已匹配的模型初筛。要求相对带宽至少 3.5%，辐射效率至少 50%，允许厚到 3.2 mm。哪块值得带回 S3？" correct={2} answers={[
          ['保留原薄板', '恢复薄板，带宽约 2.59%，效率约 43%。两个指标都差一点。'],
          ['薄板加大损耗', '带宽到了约 4.01%，效率却降到约 28%。多出来的损耗把一部分能量变成了热。'],
          ['加厚并重算尺寸', '带宽约 3.74%，效率约 61%。采用后回到 S3，重新找 50 Ω 点。探针加长后的电抗也要算进去。'],
        ]}/>
        <DesignLink lab="S4" book={book} trial={t4} next={budget} go={['sb-S3','复查馈点']} />
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(290px, 1fr))', gap: 12, marginTop: 18 }}>
            {(['M4', 'M5', 'M6', 'M8'] as const).map((id) => (
              <MisconceptionCard
                key={id}
                item={CH07_MISCONCEPTIONS.find((m) => m.id === id)!}
                onTryPreset={handleSyncSandbox}
              />
            ))}
          </div>

          <MicroCheckGroup
            section="7.4"
            checks={CH07_MICRO_CHECKS.filter((c) => c.section === '7.4')}
            completedIds={completedMap}
            onComplete={handleCompleteCheck}
          />
          <p className="prose p7-next">如果板厚也不能再增加，能不能像八木天线一样，借另一块不接馈线的金属帮忙？下一节还要试另一种组合，让两路正交的场合成圆极化。</p>
        </section>
        <section className="sec" id="sec-7.5">
          <h2><span className="p7-n">7.5</span> 宽带化、圆极化切角微扰与小型化</h2>
          <p className="prose">第四章的八木天线借寄生振子重排空间中的场。这里叠一片没有单独馈电的铜片，让两个谐振器交换能量，试着在频率轴上拼出一段宽带。两个反射谷即使隔得很远，中间只要有一处越过门槛，就不能算一整段。</p>
          <DerivationNotes id="D9">
          </DerivationNotes>
          <p className="prose">按「载入对照组」，在 J = 0.020 和 0.025 之间切换。看两个谷之间的峰。若 2.45 GHz 正在两个谷之间，哪一次能让它也通过 VSWR ≤ 2 的要求？</p>
        <S6BroadbandCoupled linked={!t6.dirty} state={s6} onChange={setS6} f1Ghz={base6.f0Ghz} z0={t6.base.z0Ohm}/>
          <p className="prose">对照组在 2.45 GHz 的驻波比从 1.50 升到约 2.06。原本约 2.393 到 2.508 GHz 连成一段，增大耦合后，约 2.442 到 2.458 GHz 之间出现缺口。若通信必须经过 2.45 GHz，就把耦合退回前一档。</p>
        <DesignLink lab="S6" book={book} trial={t6} next={{...t6.base,pair:s6,multi:true}} tip="把这组电路参数带到 7.7，按实际频段检查。" />
          <h3>两个谐振点还能让电场转起来吗？</h3>
          <p className="prose">这次只用 7.3 的一块方片。两个模式的场彼此垂直，接收机只收一种旋向。把相差调到 90°，再切换「超前」和「滞后」。形状相同的两条轨迹能互换吗？</p>
          <InquiryLesson id="7.5" />
          <p className="prose">刚才两条轨迹的轴比都是 0 dB，转向却相反。怎样在方片上做出这种相差？同样的频率、同样的相位，只会合成一条斜直线。要得到圆，两个场必须等幅，还要相差四分之一周期。轻轻切去一对角，两个模式的谐振频率稍微错开。在它们之间工作，一个已经越过谐振点，一个还没到，相位差就出现了。</p>
          <DerivationNotes id="D7">
          <DerivationTheater
            spec={CH07_DERIVATIONS.D7}
            onCheckpointPass={() => handlePassDeriv('D7')}
            onSyncSandbox={handleSyncSandbox}
          />
          </DerivationNotes>
          <p className="prose">按「复位 Δ=0」，看完整方片的轨迹。保持 Q = 40，从零缓慢增大切角，经过 2.50% 后继续调，轨迹会一直变圆吗？再设为最佳分裂量，拖动频率游标。轴比越过 3 dB 时，游标还在灰色匹配区里吗？</p>
            <S5CircularPolTuner
              state={s5}
              onChange={setS5}
              g3Passed={g3Passed}
              onGateG3Pass={() => markGatePassed('G3')}
            />
          <DesignLink lab="S5" book={book} trial={t5} next={{...t5.base,cp:s5}} tip="保留方片的归一化双模方案，供圆极化任务调用。矩形母板尺寸不变。" />
          <GateCard
            id="G3"
            title="让方形贴片的中心轴比 AR ≤ 1 dB"
            task="在「单馈微扰」下调节两模的频率分裂量 Δ，使中心轴比不超过 1 dB。比较两路场幅和相位，记下 3 dB 轴比带宽和估算的阻抗带宽。"
            passed={g3Passed} currentPassed={s5.feedScheme === 'single' && s5LiveAr.arDb <= 1}
            statusChips={[
              { label: `Δ = ${(s5.feedScheme==='single'?s5.splitPct:0).toFixed(2)}%` },
              {
                label: `AR(f₀) = ${s5LiveAr.arDb.toFixed(2)} dB`,
                ok: s5.feedScheme==="single" && s5LiveAr.arDb <= 1.0,
                warn: s5LiveAr.arDb > 3.0,
              },
              { label: `Δφ = ${s5LiveAr.phaseDiffDeg.toFixed(1)}°`, ok: Math.abs(Math.abs(s5LiveAr.phaseDiffDeg) - 90) < 8 },
            ]}
            hintText={`当前 Q = ${s5.Q}，尝试将 Δ 调到 1/Q ≈ ${(100 / s5.Q).toFixed(2)}% 附近。`}
            passMessage="中心点达标了。单馈、等幅且分裂量接近 1/Q 时，3 dB 轴比相对带宽约为 0.347/Q。Q = 40 时只有约 0.87%，还需与匹配区取交集。"
            extraAction={{ label: '回到 S5 切换双馈 90° 电桥对比', onClick: () => scrollToEl('sb-S5') }}
          />

          <TransferCheck ask="两正交分量相差 90°，但 B 的场幅比 A 高 2 dB。还能通过中心轴比不超过 1 dB 的要求吗？" correct={1} answers={[
          ['能，相位差正好', '沿两个轴分别看峰值。相位相差四分之一周，只保证峰值错开，两个半轴仍有长短。'],
          ['不能，轴比为 2 dB', '这时两个场幅就是椭圆的长、短半轴。切到双馈 90° 电桥，把激励不平衡调到 2 dB，读中心轴比。'],
          ['不能，轴比为 4 dB', '场幅比转成分贝时已经用了 20 倍常用对数，读到的 2 dB 无需再翻倍。'],
        ]}/>
        <TradeoffTable title="圆极化四种工程实现方案对比" rows={CP_TRADEOFF_ROWS} />
          <h3>如果问题只剩空间，半波还可以折半吗？</h3>
          <ShortWall />
          <TradeoffTable title="贴片小型化四种工程路线对比" rows={MINI_TRADEOFF_ROWS} />

          <div style={{ marginTop: 20 }}>
            <WhatIfStrip items={CH07_WHAT_IF} onApply={handleSyncSandbox} />
          </div>

          <div style={{ marginTop: 16 }}>
            <MisconceptionCard
              item={CH07_MISCONCEPTIONS.find((m) => m.id === 'M7')!}
              onTryPreset={handleSyncSandbox}
            />
          </div>

          <MicroCheckGroup
            section="7.5"
            checks={CH07_MICRO_CHECKS.filter((c) => c.section === '7.5')}
            completedIds={completedMap}
            onComplete={handleCompleteCheck}
          />
          <p className="prose p7-next">短路片接到了地板上。如果把手机里留给天线的净空压缩到 2 mm，还能维持原来的带宽吗？</p>
        </section>
        <section className="sec" id="sec-7.6">
          <InquiryLesson id="7.6" />
          <p className="prose">手机边框上的断口会改变整段金属的电流路径。判断它怎样辐射，先找馈点、回流地与短路片。仅凭一道外观相似的缝，还不能断定它就是 7.1 的波导缝隙。</p>
          <AntennaShowcasePlate antennaId="pifa-terminal" />
          <DerivationNotes id="D8">
          <DerivationTheater
            spec={CH07_DERIVATIONS.D8}
            onCheckpointPass={() => handlePassDeriv('D8')}
            onSyncSandbox={handleSyncSandbox}
          />
          </DerivationNotes>
          <p className="prose">按「恢复终端」，把净空从 8 mm 压到 2 mm。金属路径没变，估算的谐振频率与带宽上限，哪一个会动？再恢复 8 mm，只加宽短路脚，沿着辐射臂算一遍有效路径。</p>
            <S7TerminalFrontier state={s7} onChange={setS7} />
          <p className="prose">只压净空时，路径公式仍给出约 2.46 GHz，带宽上限却从约 13.0% 降到 6.9%。若要求 8%，按这个模型应先保留较大净空。它只给了实现的可能，谐振频率经验式也有约 ±15% 的误差，还得装机实测。</p>
        <p className="prose">切到毫米波封装阵，从 0° 扫到 60°。若允许的扫描损失只有 3 dB，4 × 4 阵读到约 3.61 dB。换 8 × 8 阵，正侧向增益能上升，这笔相对损失会减小吗？再看反射超表面。保持周期 0.25λ，设相位台阶 45°、入射角 0°。把连续相位换成 1-bit，找找 5.12 的两个等高峰。只将入射角改成 10°，它们还关于法线对称吗？</p>
        <TransferCheck ask="封装阵从正前方扫到 60°，允许相对损失 3 dB。把 4 × 4 换成 8 × 8，能通过吗？" correct={0} answers={[
          ['仍超限', '单元方向图没有换。两种阵列相对各自正前方都损失约 3.61 dB，需减小扫描角或改变单元方向图。'],
          ['能，阵元数变为四倍', '阵元增加能提高正前方的增益。这里比较同一副阵列扫描前后的比值，切换阵元数再读扫描损失。'],
          ['能，大阵列波束更窄', '波束宽度描述峰值附近的角度范围。偏离正前方后，单元本身的响应仍会下降。'],
        ]}/>
        <ReferenceLink book={book} kind="terminal" value={{...s7,bits:Number.isFinite(s7.bits)?s7.bits:0}} load={()=>b.terminal&&setS7({...b.terminal,bits:b.terminal.bits||Infinity})}/>
          {/* Engineering Case E4: Smartphone Terminal Hand/Head Loading & SAR Safety */}
          <div style={{ marginTop: 18 }}>
            <EngineeringCaseCard spec={ENGINEERING_CASES.E4} />
          </div>

          <div style={{ marginTop: 16 }}>
            <MisconceptionCard
              item={CH07_MISCONCEPTIONS.find((m) => m.id === 'M9')!}
              onTryPreset={handleSyncSandbox}
            />
          </div>

          <MicroCheckGroup
            section="7.6"
            checks={CH07_MICRO_CHECKS.filter((c) => c.section === '7.6')}
            completedIds={completedMap}
            onComplete={handleCompleteCheck}
          />
          <p className="prose p7-next">回到开篇那块 40 mm 的板。一次漂亮的测量，能不能保证从最低信道一直用到最高信道？</p>
        </section>
        <section className="sec" id="sec-7.W">
          <h2><span className="p7-n">7.7</span> 带着自己的板，检查整个 Wi-Fi 频段</h2>
          <p className="prose">先用本章设计照原样试一次，保留铜片尺寸与馈点。工作频段是 2400–2483.5 MHz，中点 2441.75 MHz，与前面的 2450 MHz 相差 8.25 MHz。最低和最高信道都要落在同一个 VSWR ≤ 2 的连续区间内。</p>
          <DerivationNotes id="D10">
          </DerivationNotes>
          <p className="prose">选 W1，点「按本章原尺寸验收」，记下两端的驻波比。再按目标中心重算，比较两块内嵌馈电的板。最后只给厚板换探针。若只看中心频点，最容易漏掉哪一侧？</p>
          <div className="wide p7-workshop"><Ch07Workshop book={book}
            challengeScores={progress.challengeScores}
            onRecordChallenge={handleChallengeScore}
          /></div>
          <p className="prose">在 W1 的 50 Ω 对照中，薄板内嵌只能覆盖约 2410.4–2473.6 MHz。厚板内嵌扩大到约 2396.6–2487.7 MHz，换探针后下限却升到约 2431.6 MHz。先保留厚板内嵌方案，再检查 40 mm 空间、效率和介电常数偏差。标称低端只余约 3.4 MHz，高端约 4.2 MHz。回到厚板内嵌，点「叠看材料公差」。保持铜片不动，介电常数从 4.40 降到 4.20，合格区间向哪边移？再看 4.60，失守的还是同一端吗？只看标称样品就能决定量产吗？</p>
        <TransferCheck ask="另一块板从 2405 到 2495 MHz 连续满足 VSWR ≤ 2，区间外均超限。可以验收吗？" correct={1} answers={[
          ['可以，已有 90 MHz', '目标只宽 83.5 MHz，可是频带的位置也有要求。把这段区间的左端与 2400 MHz 比一比。'],
          ['不行，低端缺 5 MHz', '2400 到 2405 MHz 尚未覆盖。即使高端多出 11.5 MHz，也无法补上低端的缺口。'],
          ['不行，高端超出目标', '额外覆盖到 2495 MHz 本身不违反这里的匹配要求。应检查哪一段目标频率尚未覆盖。'],
        ]}/>
        <details className="p7-notes"><summary>换一块 3 GHz 板，练习判断该修长度还是移馈点</summary><InquiryLesson id="7.7" /></details>
        </section>
        {/* ================= 7.R 本章回顾、一页纸与知识图谱 ================= */}
        <section className="sec" id="sec-7.R">
          <ChapterExperiment id="7.8" />
          <EfficiencyTest />
          <p className="prose"><button type="button" className="ibtn sm" onClick={()=>scrollToEl("p7-map")}>回看终端示意图</button>　试着给同学指出三处不同的结构。哪处有一圈可耦合的线圈，哪处需要画一面想象的侧壁，哪处必须沿机框追踪电流？再和波导壁上的实缝比一比。</p>
          <div className="wide">
            <Ch07KnowledgeGraph
              masteredSections={masteredSections}
              onJumpSection={(sec) => scrollToEl(CH07_SECTIONS.find(s => s.num === sec)?.id ?? `sec-${sec}`)}
              onSwitchChapter={onSelectChapter}
            />
          </div>
          <p className="prose p7-next">一块贴片有两条辐射缝，却只有一路馈电。7.5 的两处反射谷也只用了一个端口。第八章把两副天线装进同一台手机，各接一路接收电路。如果两个端口的反射都很小，手机就一定能分开两条消息吗？</p>
        </section>
      </main>

      {/* ---------- Bottom Kernel Diagnostics Drawer ---------- */}
      {kernelOpen && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            zIndex: 80,
            background: 'rgba(15, 18, 25, 0.45)',
            display: 'flex',
            alignItems: 'flex-end',
            justifyContent: 'center',
            padding: 16,
          }}
          onClick={() => setKernelOpen(false)}
        >
          <div
            style={{
              width: '100%',
              maxWidth: 860,
              maxHeight: '80vh',
              overflowY: 'auto',
              background: 'var(--c-panel)',
              border: '1px solid var(--c-rule2)',
              borderRadius: 10,
              padding: 18,
              boxShadow: '0 18px 48px rgba(0,0,0,0.28)',
            }}
            onClick={(e) => e.stopPropagation()}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
              <div>
                <div style={{ fontSize: 14, fontWeight: 600, color: 'var(--c-ink)' }}>
                  缝隙天线和微带天线物理计算引擎与第 7 章核心铁律核验
                </div>
                <div style={{ fontSize: 12, color: 'var(--c-ink3)', fontFamily: 'var(--f-mono)' }}>
                  c₀ = {C0.toExponential(6)} m/s · 纯 TypeScript 双精度确定性电磁计算引擎
                </div>
              </div>
              <button type="button" className="ibtn sq" onClick={() => setKernelOpen(false)} aria-label="关闭基准校验抽屉">
                <X size={15} />
              </button>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: 10 }}>
              <div style={{ padding: 10, borderRadius: 6, background: 'var(--c-sunk)', fontSize: 12, fontFamily: 'var(--f-mono)' }}>
                <div style={{ color: 'var(--c-ink3)', marginBottom: 4 }}>S1 传输线模型实时快照</div>
                <div>W = {s1DesignSnap.WMm.toFixed(3)} mm</div>
                <div>L = {s1DesignSnap.LMm.toFixed(3)} mm</div>
                <div>ε_eff = {s1DesignSnap.epsEff.toFixed(4)} · ΔL = {s1DesignSnap.dLMm.toFixed(3)} mm</div>
              </div>
              <div style={{ padding: 10, borderRadius: 6, background: 'var(--c-sunk)', fontSize: 12, fontFamily: 'var(--f-mono)' }}>
                <div style={{ color: 'var(--c-ink3)', marginBottom: 4 }}>S3 谐振器匹配快照</div>
                <div>R_edge = {s3Live.slot.rEdgeOhm.toFixed(1)} Ω · R_in = {s3Live.rin.toFixed(1)} Ω</div>
                <div>|S₁₁|_min = {s3Live.sw.s11MinDb.toFixed(2)} dB @ {s3Live.sw.fMinGhz.toFixed(4)} GHz</div>
                <div>η_rad = {(s3Live.q.etaRad * 100).toFixed(1)}% (同步显示 ✓)</div>
              </div>
              <div style={{ padding: 10, borderRadius: 6, background: 'var(--c-sunk)', fontSize: 12, fontFamily: 'var(--f-mono)' }}>
                <div style={{ color: 'var(--c-ink3)', marginBottom: 4 }}>S4 Q 值预算实时快照</div>
                <div>Q_rad={s4QSnap.qRad.toFixed(1)} · Q_d={s4QSnap.qD.toFixed(1)} · Q_c={s4QSnap.qC.toFixed(0)}</div>
                <div>FBW = {s4QSnap.fbwPct.toFixed(2)}% · η = {(s4QSnap.etaRad * 100).toFixed(1)}%</div>
                <div>h/λ₀ = {s4QSnap.hOverLambda0.toFixed(4)} · TE₁={s4QSnap.te1CutoffGhz.toFixed(1)} GHz</div>
              </div>
              <div style={{ padding: 10, borderRadius: 6, background: 'var(--c-sunk)', fontSize: 12, fontFamily: 'var(--f-mono)' }}>
                <div style={{ color: 'var(--c-ink3)', marginBottom: 4 }}>S7 AiP 阵列快照</div>
                <div>{s7.aipBandGhz} GHz · {s7.aipN}×{s7.aipN} ({s7AipSnap.apertureSideMm.toFixed(1)} mm)</div>
                <div>D_max = {s7AipSnap.apertureLimitDbi.toFixed(2)} dBi</div>
                <div>扫描 {s7.aipScanDeg}° 变化 = {s7AipSnap.scanLossDb.toFixed(2)} dB</div>
              </div>
              <div style={{ padding: 10, borderRadius: 6, background: 'var(--c-sunk)', fontSize: 12, fontFamily: 'var(--f-mono)' }}>
                <div style={{ color: 'var(--c-ink3)', marginBottom: 4 }}>S8 WR-90 波导纵缝阵快照</div>
                <div>λ_g = {(s8SlotSnap?.lambdaGMm ?? 0).toFixed(2)} mm · f_c = {(s8SlotSnap?.cutoffFreqGhz ?? 0).toFixed(2)} GHz</div>
                <div>{s8.offsetMm===0?"中线不耦合":<>N = {s8.nSlots} 缝 · 频扫 θ_s = {(s8SlotSnap?.squintDeg ?? 0) >= 0 ? '+' : ''}{(s8SlotSnap?.squintDeg ?? 0).toFixed(2)}°</>}</div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
      </MathProse>
  );
}
