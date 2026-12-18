import { ChapterQuestionMap } from '../publication/ChapterQuestionMap.tsx';
import { spacingExercise } from './ch08/acceptance.ts';
import { scrollToChapterTarget as scrollToEl } from './scrollToChapterTarget.ts';
import { ChapterExperiment } from '../components/lesson/discovery/Discovery.tsx';
import { InquiryLesson } from '../components/lesson/InquiryLesson.tsx';
import { SamplingOpening } from '../components/lesson/SamplingOpening.tsx';
import { withBaseUrl } from '../utils/assetUrl.ts';
import { ChapterOpening } from '../publication/ChapterOpening.tsx';
import { ChapterNavControl } from '../publication/ChapterNavControl.tsx';
import { AntennaShowcasePlate } from '../components/AntennaShowcasePlate.tsx';
import { memo, useCallback, useEffect, useMemo, useState } from 'react';
import { Cpu, Moon, Sun, X } from 'lucide-react';
import {
  DEFAULT_VNA_ERRORS,
  analyzeCoupledDipoles,
  buildChannelMatrix,
  eccFromEmbeddedPatterns,
  eccFromSParams,
  farFieldDistanceM,
  fdtdDispersionFormula,
  mimoCapacityFromH,
  requiredReflectivityForSllDb,
} from '../kernel/mimo/index.ts';
import {
  CH08_DERIVATIONS,
  CH08_MICRO_CHECKS,
  CH08_MISCONCEPTIONS,
  CH08_SECTIONS,
  CH08_WHAT_IF,
  CH08_WORKSHOP_CASES,
  Ch08MainlineKey,
} from '../data/ch08Data.ts';
import { Formula } from '../components/Formula.tsx';
import { DerivationTheater } from '../components/DerivationTheater.tsx';
import {
  GateCard,
  MicroCheckGroup,
  MisconceptionCard,
  WhatIfStrip,
} from '../components/PedagogyCards.tsx';
import { ProcessStrip } from '../components/ch08/ProcessStrip.tsx';
import { ChapterHeroStage } from '../components/hero3d/ChapterHeroStage.tsx';
import { S1MimoPipes as RawS1MimoPipes } from '../components/ch08/S1MimoPipes.tsx';
import { S2CouplingEccBench as RawS2CouplingEccBench } from '../components/ch08/S2CouplingEccBench.tsx';
import { S3AdaptiveBeamBench as RawS3AdaptiveBeamBench } from '../components/ch08/S3AdaptiveBeamBench.tsx';
import { S4CemLab as RawS4CemLab } from '../components/ch08/S4CemLab.tsx';
import { S5AnechoicChamber as RawS5AnechoicChamber } from '../components/ch08/S5AnechoicChamber.tsx';
import { S6NearFieldTransform as RawS6NearFieldTransform } from '../components/ch08/S6NearFieldTransform.tsx';
import { S7VnaCalBench as RawS7VnaCalBench, S7GainBench as RawS7GainBench } from '../components/ch08/S7VnaCalBench.tsx';
import { TwoMessages, SingularView } from './ch08/TwoMessages.tsx';
import { DerivationNotes } from './ch08/DerivationNotes.tsx';
import { useDesign, useTrial, TransferQuestion } from './ch08/SharedDesign.tsx';
import { names, linkResult, phoneResult, type Lab } from './ch08/design.ts';
import './ch08/reading.css';
import { Ch08Workshop } from '../components/ch08/Ch08Workshop.tsx';
import { NearFieldFocusingSandbox } from '../components/NearFieldFocusingSandbox.tsx';
import { PhysicsGuidedInversionSandbox } from '../components/PhysicsGuidedInversionSandbox.tsx';
import type { NearFieldFocusingResult } from '../kernel/frontier6g/nearFieldFocusing.ts';
import type { ArrayInversionResult } from '../kernel/aiPhysics/arrayInversion.ts';
import { LabExportToolbar } from '../components/LabExportToolbar.tsx';
import { Ch08KnowledgeGraph } from '../components/ch08/Ch08KnowledgeGraph.tsx';
import { MathProse } from '../components/RichText.tsx';

const S1MimoPipes=memo(RawS1MimoPipes);
const S2CouplingEccBench=memo(RawS2CouplingEccBench);
const S3AdaptiveBeamBench=memo(RawS3AdaptiveBeamBench);
const S4CemLab=memo(RawS4CemLab);
const S5AnechoicChamber=memo(RawS5AnechoicChamber);
const S6NearFieldTransform=memo(RawS6NearFieldTransform);
const S7VnaCalBench=memo(RawS7VnaCalBench);
const S7GainBench=memo(RawS7GainBench);
const STORAGE_KEY = 'em_ch08_progress_v1';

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

interface Chapter08Props {
  theme: 'light' | 'dark';
  onToggleTheme: () => void;
  onSelectChapter: (ch: 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | 11 | 12) => void;
}

export function Chapter08({ theme, onToggleTheme, onSelectChapter }: Chapter08Props) {
  const [progress, setProgress] = useState<SavedProgress>(() => loadProgress());
  const [activeSec, setActiveSec] = useState<string>('s8-0');
  const [visitedSecs, setVisitedSecs] = useState<Set<string>>(() => new Set(['s8-0']));
  const [kernelOpen, setKernelOpen] = useState(false);


  const book=useDesign();
  const [phase,setPhase]=useState(book.saved.S1?.phaseDeg ?? 0);
  const one=useTrial(book,'S1',p=>setPhase(p.phaseDeg??0));
  const two=useTrial(book,'S2');
  const three=useTrial(book,'S3');
  const four=useTrial(book,'S4');
  const five=useTrial(book,'S5');
  const six=useTrial(book,'S6');
  const seven=useTrial(book,'S7');
  const gain=useTrial(book,'gain',p=>seven.send(prev=>({...prev,...seven.live,dutMag:p.dutMag})));
  const focus=useTrial(book,'XL');
  const inverse=useTrial(book,'AI');
  const plan=useTrial(book,'plan');
  const [nfLive, setNfLive] = useState<NearFieldFocusingResult | null>(null);
  const [invLive, setInvLive] = useState<ArrayInversionResult | null>(null);

  const phone=useMemo(()=>book.saved.S2 && phoneResult(book.saved.S2),[book.saved.S2]);
  const link=useMemo(()=>book.saved.S1 && linkResult(book.saved.S1),[book.saved.S1]);
  const activeCase=CH08_WORKSHOP_CASES.find(c=>c.id===plan.live?.caseId)??CH08_WORKSHOP_CASES[0];
  const [reportAudit, setAudit]=useState<{uncertainty:number; notes:string[]}>({uncertainty:0,notes:[]});
  const {send:setS1Preset}=one, {send:setS2Preset}=two, {send:setS3Preset}=three, {send:setS4Preset}=four,
    {send:setS5Preset}=five, {send:setS6Preset}=six, {send:setS7Preset}=seven;
  const storeFocus=focus.snap, storeInv=inverse.snap;
  const onFocus=useCallback((r:NearFieldFocusingResult)=>{setNfLive(r);storeFocus(r.params)},[storeFocus]);
  const onInv=useCallback((r:ArrayInversionResult)=>{setInvLive(r);storeInv(r.params)},[storeInv]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(progress));
    } catch {
      // ignore storage errors
    }
  }, [progress]);

  // Section IntersectionObserver
  useEffect(() => {
    const els = CH08_SECTIONS.map((s) => document.getElementById(s.id)).filter(
      (el): el is HTMLElement => el !== null,
    );
    if (els.length === 0) return;

    const io = new IntersectionObserver(
      (entries) => {
        const visible = entries
          .filter((e) => e.isIntersecting)
          .sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top);
        if (visible.length > 0) {
          const secId = visible[0].target.id;
          setActiveSec(secId);
          setVisitedSecs((prev) => {
            if (prev.has(secId)) return prev;
            const next = new Set(prev);
            next.add(secId);
            return next;
          });
        }
      },
      { rootMargin: '-18% 0px -62% 0px', threshold: 0 },
    );

    els.forEach((el) => io.observe(el));
    return () => io.disconnect();
  }, []);

  const markGatePassed = useCallback((gateId: 'G1' | 'G2' | 'G3') => {
    setProgress((prev) =>
      prev.passedGates.includes(gateId)
        ? prev
        : { ...prev, passedGates: [...prev.passedGates, gateId] },
    );
  }, []);

  const spacingGate = useMemo(()=>two.live && spacingExercise(two.live), [two.live]);
  useEffect(() => {
    if (spacingGate?.passed) markGatePassed('G1');
  }, [spacingGate?.passed,markGatePassed]);
  const handleGateG2Pass = useCallback(() => markGatePassed('G2'), [markGatePassed]);
  const handleGateG3Pass = useCallback(() => markGatePassed('G3'), [markGatePassed]);

  const handleCheckComplete = useCallback((id: string, ok: boolean) => {
    if (!ok) return;
    setProgress((prev) =>
      prev.completedChecks.includes(id)
        ? prev
        : { ...prev, completedChecks: [...prev.completedChecks, id] },
    );
  }, []);

  const handleDerivCheckpoint = useCallback((id: string) => {
    setProgress((prev) =>
      prev.passedDerivs.includes(id)
        ? prev
        : { ...prev, passedDerivs: [...prev.passedDerivs, id] },
    );
  }, []);

  const handleChallengeScore = useCallback((id: string, score: number) => {
    setProgress((prev) => ({
      ...prev,
      challengeScores: { ...prev.challengeScores, [id]: Math.max(prev.challengeScores[id] ?? 0, score) },
    }));
  }, []);

  const handleSyncSandbox = useCallback((sandboxId: string, preset: Record<string, unknown>, shouldScroll = true) => {
    const nonce = Date.now();
    if (sandboxId === 'S1') {
      setS1Preset({ ...preset, _nonce: nonce });
      if (shouldScroll) scrollToEl('sb-s1');
    } else if (sandboxId === 'S2') {
      setS2Preset({ ...preset, _nonce: nonce });
      if (shouldScroll) scrollToEl('sb-s2');
    } else if (sandboxId === 'S3') {
      setS3Preset({ ...preset, _nonce: nonce });
      if (shouldScroll) scrollToEl('sb-s3');
    } else if (sandboxId === 'S4') {
      setS4Preset({ ...preset, _nonce: nonce });
      if (shouldScroll) scrollToEl('sb-s4');
    } else if (sandboxId === 'S5') {
      setS5Preset({ ...preset, _nonce: nonce });
      if (shouldScroll) scrollToEl('sb-s5');
    } else if (sandboxId === 'S6') {
      setS6Preset({ ...preset, _nonce: nonce });
      if (shouldScroll) scrollToEl('sb-s6');
    } else if (sandboxId === 'S7') {
      setS7Preset({...preset,_nonce:nonce});
      if (shouldScroll) scrollToEl('sb-s7');
    }
  }, []);

  const completedMap = useMemo(() => {
    const m: Record<string, boolean> = {};
    for (const id of progress.completedChecks) m[id] = true;
    return m;
  }, [progress.completedChecks]);

  const g1Passed = progress.passedGates.includes('G1');
  const g2Passed = progress.passedGates.includes('G2');
  const g3Passed = progress.passedGates.includes('G3');

  const activeSecMeta = CH08_SECTIONS.find((s) => s.id === activeSec) ?? CH08_SECTIONS[0];
  const activeLine: Ch08MainlineKey = activeSecMeta.mainline ?? 'multi';

  // Live em-kernel/mimo verification snapshot for Kernel Peek Drawer
  const kernelSnap = useMemo(() => {
    const hI2 = buildChannelMatrix(2, 2, 'identity');
    const cI2 = mimoCapacityFromH(hI2, 20);
    const lossy = analyzeCoupledDipoles({ dLambda: 0.1, lossOhm: 30, matchMode: 'conjugate' });
    const eccS = eccFromSParams(lossy.s11, lossy.s21, lossy.s21, lossy.s11).ecc;
    const eccP = eccFromEmbeddedPatterns(lossy, { nTheta: 32, nPhi: 64, scattering: '3d' }).ecc;
    const disp10 = fdtdDispersionFormula(10, 0.5, 20);
    const rff12 = farFieldDistanceM(1.2, 12);
    const reqRefl30 = requiredReflectivityForSllDb(30, 1.0, 'both');
    return { cI2, lossy, eccS, eccP, disp10, rff12, reqRefl30 };
  }, []);

  const checksBySec = (sec: string) => CH08_MICRO_CHECKS.filter((c) => c.section === sec);

  return (
    <MathProse>
    <div id="top" className="chapter-eight">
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

        <ChapterNavControl currentChapter={8} />

        <span className="where num">
          {activeSecMeta.num} {activeSecMeta.shortTitle}
        </span>
        <span className="sp" />

        <nav className="lines" aria-label="第 8 章三条主线">
          <span className={activeLine === 'multi' ? 'on' : ''} data-l="multi">
            <i />
            多天线
          </span>
          <span className={activeLine === 'simulate' ? 'on' : ''} data-l="simulate">
            <i />
            仿真
          </span>
          <span className={activeLine === 'measure' ? 'on' : ''} data-l="measure">
            <i />
            测量
          </span>
        </nav>

        <div className="capsule" title="迁移练习与随堂自测完成进度">
          <b>进度</b>
          练习 {progress.passedGates.length}/3 · 自测 {progress.completedChecks.length}/{CH08_MICRO_CHECKS.length}
        </div>

        <button
          type="button"
          className="ibtn sm"
          onClick={() => setKernelOpen(true)}
          title="查看底层 MIMO 与现代天线计算引擎实时核验与四条铁律"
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

      {/* ---------- Engineering Process Strip ---------- */}
      <ProcessStrip activeSectionId={activeSec} onJump={scrollToEl} />

      {/* ---------- Left Causal-Chain Tick Rail ---------- */}
      <nav className="rail" aria-label="第 8 章因果导轨">
        {CH08_SECTIONS.map((s) => {
          const isOn = activeSec === s.id;
          const isDone = visitedSecs.has(s.id) && !isOn;
          return (
            <a
              key={s.id}
              href={`#${s.id}`}
              data-l={s.mainline ?? 'multi'}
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

      {/* ---------- Hero & §8.0 Opening ---------- */}
      <section className="hero-ch01" id="s8-0">
        <div className="hero-ch01-inner">
          <ChapterOpening chapter={8} />
          <ChapterHeroStage stageId="ch08" />

          <p className="e8-opening">先把第七章的两道辐射缝换成两个接收端口。交换两条消息，哪个端口能察觉？把这次读数留下，到 8.8 再判断哪些结论能写进验收报告。每次实验都可以先试调，点「采用这次设计」再带到 8.8。记录保存在本机。</p>
          <ChapterQuestionMap chapter={8} practiced={{ '8.1': g1Passed, '8.2': g2Passed, '8.3': g3Passed }} />
        </div>
      </section>

      {/* ---------- Main Editorial Column ---------- */}
      <main className="page">
        {/* ================= §8.1 MIMO & ECC ================= */}
        <section className="sec" id="s8-1">
          <h2><span className="num">8.1</span>　两副天线都匹配得很好，为什么还分不开两条消息？</h2>
          <figure className="wide e8-phone">
            <img src={withBaseUrl('/src/assets/images/mate70_frame_ifa_teardown_1796744800949.webp')}
              alt="手机拆开后的金属边框、主板和内部器件，观察边缘可用空间" />
            <figcaption><b>沿手机的边框找位置</b>
              <p>第七章，一块贴片两端的缝隙可以一起辐射，却受同一个馈电信号驱动。现在给手机两条独立的接收电路，在边缘留出最多 20 mm 的天线中心距。</p>
              <p>逐个测端口，另一个接匹配负载。反射都很小。把手机接回基站，同时发 A 和 B，能分别读出它们吗？</p>
              <small>图示安装空间。下文用 3.5 GHz 教学算例，数值不代表图中机型。</small>
            </figcaption>
          </figure>
          <p>先单独发一次已知的 A，再只发 B。这两个已知信号叫<strong>导频</strong>。记下它们各自在手机两端留下的幅度和相位。随后同时发 2 和 1，交换两数，看看哪一个读数暴露了交换。</p>
          <div className="wide" id="two-messages"><TwoMessages phase={phase} onPhase={setPhase}/></div>
          <h3>两个数，究竟给了几个条件？</h3>
          <p>把只发 A 的两只读数竖排成一列，B 的读数排在右边，就得到<strong>信道矩阵</strong> <Formula tex="\mathbf H"/>。列对应发送端，行对应接收端。两端口的反射系数只告诉我们多少波被退回。这里的四个复数还取决于发射天线、传播路径和接收天线。</p>
          <div className="e8-equation">
            <Formula display tex={String.raw`\mathbf H=\frac{1}{\sqrt 2}\begin{bmatrix}1&1\\1&${phase===0?'1':phase===180?'-1':'e^{j'+phase+'^\\circ}'}\end{bmatrix}`}/>
            <div className="e8-row"><span>只改右下角</span>{[0,5,180].map(d=>
              <button key={d} type="button" aria-pressed={phase===d} onClick={()=>setPhase(d)}>{d}°</button>)}</div>
            <output>{phase===0?'两列完全重合。分不清 A 和 B。':phase===180?'两列正交。相加留下 A，相减留下 B。':'两列不同。相减以后，B 的系数幅度为 '+(Math.SQRT2*Math.sin(phase*Math.PI/360)).toFixed(4)+'。'}</output>
          </div>
          <p>电磁场可以叠加，所以 <Formula tex="\mathbf y=\mathbf H\mathbf x+\mathbf n"/>。若两行相同，两次读数都只告诉你总和。让第二行中 B 的相位转过 180°，就多知道了一个差。把和与差相加、相减，可以各取回一个数。</p>
          <p><strong>如果只转 5° 呢？</strong> 两式相减能消去 A，但接下来要除以很小的 <Formula tex="e^{j\varphi}-1"/>，读数误差也跟着放大。秩告诉我们无噪声时能否分开，奇异值告诉我们最难辨认的那一路有多弱。</p>
          <div className="wide"><SingularView phase={phase} onPhase={setPhase}/></div>
          <p>把输入和输出各换一组正交坐标，两个混合方程就变为各自乘一个数。这就是奇异值分解（SVD）。在等功率、白噪声的假设下，每路的信噪比为 <Formula tex="\rho\sigma_i^2/N_t"/>。各路能传多少，再相加，就得到单位带宽的总速率上限。</p>
          <DerivationNotes id="D1">
            <DerivationTheater
              spec={CH08_DERIVATIONS.D1}
              onSyncSandbox={handleSyncSandbox}
              onCheckpointPass={handleDerivCheckpoint}
            />
          </DerivationNotes>
          <details className="wide e8-further"><summary>换一个角度复习　两路功率相同，点云怎样缩成一条线？含原探究和笔记</summary>
            <InquiryLesson id="8.1"/>
          </details>
          <h3>把消息送回真实的传播环境</h3>
          <p>点 S1 的「重置」，保持 20 dB。分别试 0°、5° 和 180°。三次总功率都相同，哪两次能在无噪声时解出两条消息？再看第二路每秒每赫兹能贡献多少比特。</p>
          <S1MimoPipes preset={one.preset} onSnapshot={one.snap} phase={phase} onPhase={setPhase}/>
          {one.bar}
          <TransferQuestion topic="second"/>
          <details className="wide e8-further"><summary>若传播路径也在变，单次样本还够吗？</summary>
            <p>在 S1 换成瑞利或莱斯信道，对照一次样本、多次平均和较差时的表现。再将两阵列放进视距环境，只调间距，试着找回第二路。记下当前样本的第二奇异值，再看它能否代表其他地点。</p>
          </details>
          <WhatIfStrip items={CH08_WHAT_IF.slice(0,1)} onApply={handleSyncSandbox}/>
          <p>用多副天线传同一条消息，可以同相合并提高信噪比，也可以利用衰落不完全同步的支路降低掉线概率。这分别是<strong>阵列增益</strong>和<strong>分集</strong>。在同一时频资源里传不同消息，才用到了这里研究的<strong>空间复用</strong>。</p>
          <MisconceptionCard item={CH08_MISCONCEPTIONS[0]} onTryPreset={handleSyncSandbox} />

          <h3>回到手机。20 mm 还能再省一半吗？</h3>
          <p>第 4.4 节，八木天线借互耦让没接馈线的振子也流过电流。现在另一根振子接着负载，一部分能量经互耦进入它。还要扣除反射与材料损耗，剩下的辐射功率除以入射功率，才得到总效率。</p>
          <p>换个问题。让另一端口匹配终接，分别激励两副天线，测出带相位、极化的<strong>嵌入式方向图</strong>。按来波的角度分布加权，比较它们的重叠，就能估计包络相关系数（ECC）。它描述指定环境里的统计相关性，不能替你数出刚才某一时刻的独立信道。</p>
          <p>下面先用两根平行半波振子隔离出间距的作用。用「共轭匹配」时补偿单元自抗，并以自阻为参考，耦合仍会引起反射。点 S2 的「重置」，保持三维来波，先试 20 mm 和 10 mm。若只给 10 mm，总效率要到 60%、方向图 ECC 不超过 0.10，先卡在哪一项？再固定在 0.10λ，加 30 Ω 电阻。<strong>反射更小了，少掉的能量去了哪里？</strong></p>
          <DerivationNotes id="D2">
            <DerivationTheater
              spec={CH08_DERIVATIONS.D2}
              onSyncSandbox={handleSyncSandbox}
              onCheckpointPass={handleDerivCheckpoint}
            />
          </DerivationNotes>
          <S2CouplingEccBench preset={two.preset} onSnapshot={two.snap} />
          {two.bar}
          <WhatIfStrip items={CH08_WHAT_IF.slice(1,2)} onApply={handleSyncSandbox}/>
          <p>10 mm 时总效率还有约 62.7%，方向图 ECC 却升到约 0.196。再把间距缩到 0.10λ，串入 30 Ω，S 参数估计约 0.011，方向图积分却约 0.525。只看端口无法把发热和辐射分开。下面的无耗振子练习要求 80%，8.8 的整机任务另给 60%，别把练习门槛写成产品规格。</p>
          <GateCard
            id="G1"
            title="给无耗双振子找出最小可用间距"
            task="点 S2 的“G1 无耗三维基准”，从 0.140λ 向上调，每档 0.005λ。方向图 ECC ≤ 0.10 和总效率 ≥ 80%，哪项先满足？停在两项都满足的第一档。"
            passed={g1Passed} currentPassed={spacingGate?.passed ?? false}
            statusChips={[
              { label: '三维来波、无耗、共轭匹配', ok: spacingGate?.reference },
              { label: `方向图 ECC ${spacingGate?.ecc.toFixed(4) ?? '—'}（≤ 0.10）`, ok: !!spacingGate && spacingGate.ecc<=.1 },
              { label: `总效率 ${spacingGate ? (spacingGate.eta*100).toFixed(3) : '—'}%（≥ 80%）`, ok: !!spacingGate && spacingGate.eta>=.8 },
              { label: '两项均合格的第一档', ok: spacingGate?.passed },
            ]}
            hintText="先比较 0.140λ、0.145λ 的 ECC，再在 0.195λ、0.200λ 和 0.205λ 之间比较总效率。"
            passMessage="由小到大调，ECC 先过线。间距 0.199λ 时总效率仍只有约 79.97%，约 0.19921λ 才达到 80%。因此滑块第一档合格间距是 0.200λ。"
            extraAction={{
              label: '再试一次：打开 30 Ω 损耗验证 M3',
              onClick: () => handleSyncSandbox('S2', { dLambda: 0.1, lossOhm: 30 }),
            }}
          />

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(290px,100%), 1fr))', gap: 14, margin: '16px 0' }}>
            <MisconceptionCard item={CH08_MISCONCEPTIONS[1]} onTryPreset={handleSyncSandbox} />
            <MisconceptionCard item={CH08_MISCONCEPTIONS[2]} onTryPreset={handleSyncSandbox} />
          </div>

          <p>带到 8.8 的是两份不同的证据。S1 的导频和噪声告诉你此刻能分辨几路。S2 的总效率与方向图重叠告诉你这一对天线在指定来波条件下表现怎样。把两份结论分开记，再换到大阵列。</p>
          <h3>再看基站。两个用户在同一方向，距离不同，能分开吗？</h3>
          <AntennaShowcasePlate antennaId="massive-mimo" />
          <p>在足够大的阵列前，远近两个位置看见的波前曲率不同。用 <Formula tex="2D^2/\lambda"/> 估算远场起点。在辐射近场，依次用平面波和球面波配相，比较目标点和同角度另一用户的响应。能聚焦到一点，还要检查焦区有多长。</p>
          <NearFieldFocusingSandbox preset={focus.preset} onResultChange={onFocus}/>
          {focus.bar}
          <MicroCheckGroup
            section="8.1"
            checks={checksBySec('8.1')}
            completedIds={completedMap}
            onComplete={handleCheckComplete}
          />
          <p>两路信号的空间响应不同，就有机会把它们分开。如果其中一路恰好是干扰，我们该给各阵元多大的权重？</p>
        </section>

        {/* ================= §8.2 Adaptive Arrays ================= */}
        <section className="sec" id="s8-2">
          <InquiryLesson id="8.2" />

          <p>刚才要同时保住两条消息。现在只保留一路，另一方向的来波会妨碍接收。第 5 章里我们预先指定了幅相。现在让干扰源移动，原来的零点可能偏了。先记录多次阵元电压，估计哪些分量总是一起变化。把这些两两关系排成矩阵，就是协方差 <Formula tex="\mathbf R=E[\mathbf x\mathbf x^H]"/>（信号取零均值）。</p>
          <p>直接追求最小输出功率会把所有权值都调成零。于是先约定目标方向响应为 1，再把剩下的输出功率压低。这就得到最小方差无失真响应（MVDR）。有训练参考时，还可以用最小均方算法（LMS）根据每次误差逐步调整。</p>
          <DerivationNotes id="D3">
            <DerivationTheater
              spec={CH08_DERIVATIONS.D3}
              onSyncSandbox={handleSyncSandbox}
              onCheckpointPass={handleDerivCheckpoint}
            />
          </DerivationNotes>
          <p>第一轮只改来向。让干扰从 30° 移到 20°，再与信号同向。哪一次连 MVDR 也保不住输出？第二轮点任一步长，干扰回到 30°，这次只用最后 200 步的均值验收。</p>
          <S3AdaptiveBeamBench preset={three.preset} onSnapshot={three.snap} onGateG2Pass={handleGateG2Pass} />
          {three.bar}
          <GateCard
            id="G2"
            title="只有 1000 步，能让输出 SINR 达到 5.8 dB 吗？"
            task="在 S3 比较三档 LMS 步长。固定 8 元阵、正前方目标、30° 方向的 20 dB 干扰和准确指向，找出训练不发散且最后 200 步平均 SINR 至少为 5.8 dB 的一档。"
            passed={g2Passed}
            statusChips={[
              { label: '模式：LMS 迭代', ok: g2Passed },
              { label: '目标：不发散且稳态 SINR ≥ 5.8 dB', ok: g2Passed },
            ]}
            hintText="先比较最小和最大两档，再到它们之间试一档。比较同一段训练的均值，避开偶然出现的峰值。"
            passMessage="这组样本下，步长兼顾了收敛速度和末段波动。换一组干扰强度，还要重新检查。"
          />

          <TransferQuestion topic="training"/>
          <MisconceptionCard item={CH08_MISCONCEPTIONS[3]} onTryPreset={handleSyncSandbox} />

          <WhatIfStrip items={CH08_WHAT_IF.slice(2, 3)} onApply={handleSyncSandbox} />

          <MicroCheckGroup
            section="8.2"
            checks={checksBySec('8.2')}
            completedIds={completedMap}
            onComplete={handleCheckComplete}
          />
          <p>这里假设每个阵元对入射波的响应已知。装上手机外壳，旁边还有电池和手掌，怎样得到这些响应？</p>
        </section>

        {/* ================= §8.3 CEM Selection & FDTD ================= */}
        <section className="sec" id="s8-3">
          <InquiryLesson id="8.3" />

          <p>第 2 章从已知电流算场。现在只知道结构、材料和馈电，要反过来求满足边界条件的电流或场。开放空间的金属结构可用表面积分方程配合矩量法（MoM），细节丰富的介质结构可用有限元（FEM），要观察宽带脉冲在材料中传播，可试时域有限差分（FDTD）。</p>
          <p>把电场和磁场交错放置，用相邻采样点的差估计旋度，再交替推进半个时间步。空间步长减小，时间步也得缩短。先看场值能否保持有界，再看峰值是否按时到达。<strong>稳定的结果也可能积累相位误差。</strong></p>
          <DerivationNotes id="D4">
            <DerivationTheater
              spec={CH08_DERIVATIONS.D4}
              onSyncSandbox={handleSyncSandbox}
              onCheckpointPass={handleDerivCheckpoint}
            />
          </DerivationNotes>
          <p>上图给三维网格加密，三个方向的格数都增加。S4 只沿一个方向传播，空间步长减半只会让这一路的格数翻倍。保持库朗数和传播距离不变，时间步数仍要翻倍。因此一维更新次数约变成 4 倍，三维才是 16 倍。固定 S = 0.50，先试每波长 20 格、32 格，再逐格往回退。走完 20λ，哪两档恰好夹住 10°？</p>
          <S4CemLab preset={four.preset} onSnapshot={four.snap} onGateG3Pass={handleGateG3Pass} />
          {four.bar}
          <TransferQuestion topic="grid"/>
          <WhatIfStrip items={CH08_WHAT_IF.slice(3,4)} onApply={handleSyncSandbox}/>
          <GateCard
            id="G3"
            title="给 FDTD 网格做一次相位收敛达标实验"
            task="在 S4 的一维网格上保持库朗数 S = 0.50，逐渐加密。先让传播 20 个波长后的累计相位误差小于 10°，再试着找出刚好满足要求的最粗网格。"
            passed={g3Passed}
            statusChips={[
              { label: '库朗数 S = 0.50', ok: g3Passed },
              { label: '传播 20λ 后相位误差 < 10°', ok: g3Passed },
            ]}
            hintText="先用两档网格夹住 10°，再逐格调整。检查退回一格时误差是否越界。"
            passMessage="稳定性与精度要分别检查。换回 λ/10，看看同一段传播路程上误差多了多少。"
          />

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(290px,100%), 1fr))', gap: 14, margin: '16px 0' }}>
            <MisconceptionCard item={CH08_MISCONCEPTIONS[4]} onTryPreset={handleSyncSandbox} />
            <MisconceptionCard item={CH08_MISCONCEPTIONS[5]} onTryPreset={handleSyncSandbox} />
          </div>

          <MicroCheckGroup
            section="8.3"
            checks={checksBySec('8.3')}
            completedIds={completedMap}
            onComplete={handleCheckComplete}
          />
          <p>计算网格太疏会漏掉场的变化。拿探头去测同一片空间，也会漏掉吗？</p>
        </section>

        {/* ================= §8.4 Anechoic Chamber, CATR & Near-Field ================= */}
        <section className="sec" id="s8-4">
          <InquiryLesson id="8.4" opening={SamplingOpening}
            onTransfer={spacingLambda => handleSyncSandbox('S6', {
              spacingLambda, autPreset: 'uniform_sq', daLambda: 6, scanLambda: 26,
              probeDistLambda: 4, edgeWindow: false, beamDeg: 0, phaseLost: false,
            })} />

          <p>两个不同方向的波能留下完全相同的五组读数。这和 8.1 交换两数却读到同一个和一样。第六支探头放在原网格的延长线上，只是多了一份重复信息。挪到两点之间才有机会区分来向。</p>
          <h3>10 m 长的暗室，怎样测一面 1.2 m 的天线？</h3>
          <AntennaShowcasePlate antennaId="anechoic-chamber" />
          <p>先把采样放一放。第 6 章的反射面在 12 GHz 工作，波长约 25 mm。若把发射源放得太近，口径边缘比中心多走一段路，测得的方向图会同时包含天线特点和照明误差。</p>
          <p>将边缘相位差限制到 22.5°，常用的远场距离估计 <Formula tex="2D^2/\lambda"/> 约为 115.3 m。也可以让反射面把球面波准直，在较短距离内形成近似平面波的静区，这就是紧缩场（CATR）。再看墙面残余反射，对弱副瓣的影响会比对主瓣大得多。</p>
          <DerivationNotes id="D5">
            <DerivationTheater
              spec={CH08_DERIVATIONS.D5}
              onSyncSandbox={handleSyncSandbox}
              onCheckpointPass={handleDerivCheckpoint}
            />
          </DerivationNotes>
          <p>点“1.2 m 大口径 · 12 GHz · 10 m”，先在“远场暗室”读直接照射的边缘相位差。切到“紧缩场 CATR”，哪一次能满足 22.5° 的要求？若选紧缩场，还得核对静区能否容下整面天线。场地若没有准直镜，点底部「带入口径，去 S6 扫描」。</p>
          <S5AnechoicChamber preset={five.preset} onSnapshot={five.snap}
            onTransfer={p=>handleSyncSandbox('S6',{...p})}
            onJumpNearField={() => scrollToEl('sb-s6')}/>
          {five.bar}
          <MisconceptionCard item={CH08_MISCONCEPTIONS[6]} onTryPreset={handleSyncSandbox} />
          <h3>如果直接记录弯曲的波前呢？</h3>
          <p>扫描面上的每一点都留住幅度和相位。试探一个方向，按这个方向撤掉各点应有的相位差再相加。对所有方向重复，就是第 6 章的二维傅里叶变换。<strong>采多密决定哪些方向会混叠，扫多宽影响哪些角度可信。丢了相位，两种改进都补不回来。</strong></p>
          <DerivationNotes id="D6">
            <DerivationTheater
              spec={CH08_DERIVATIONS.D6}
              onSyncSandbox={handleSyncSandbox}
              onCheckpointPass={handleDerivCheckpoint}
            />
          </DerivationNotes>
          <p>保留这面 1.2 m 反射面，探距换成 0.15 m。若每天只能测 13,000 点，S6 里哪一档能扫完？先对比 ±30° 与 ±45° 的点数，再点「用这组参数扫描」。将波束斜指 20°，只丢弃相位，变换后还认得出原来的来向吗？</p>
          <S6NearFieldTransform preset={six.preset} onSnapshot={six.snap}/>
          {six.bar}
          <TransferQuestion topic="scan"/>
          <p>把扫描结果写回 8.8 时，要注明有效角域和探头修正。平面扫描适合前向集中的天线。手机要比较两个端口在整个球面上的复方向图，需要覆盖各个方向和两种极化，可用球面扫描或多探头测量。</p>
          <WhatIfStrip items={CH08_WHAT_IF.slice(4, 5)} onApply={handleSyncSandbox} />

          <MicroCheckGroup
            section="8.4"
            checks={checksBySec('8.4')}
            completedIds={completedMap}
            onComplete={handleCheckComplete}
          />
        </section>

        {/* ================= §8.5 AI-Era Physics-Guided Inversion ================= */}
        <section className="sec" id="s8-5">
          <InquiryLesson id="8.5" />

          <p>上一节从 ±30° 扩大到 ±45°，测点数从 12,321 增到 14,884。若只有 13,000 次测量机会，能否用正前方的一段数据先做预测，另留一个角度专门核验？把 8.1 的弱模态倒过来看，除以很小的奇异值，微小的测量噪声也会被放大。</p>
          <p>用第 5 章的阵元位置限定能生成的方向图，再对过大的权值加惩罚。这种正则化能降低噪声放大，也可能把真实的弱分量压掉。选「标准窄角观测」，先猜多项式和阵流形哪一条在 60° 更准。揭晓后改选「正则化不足对照」。若训练区更贴近样本，盲区误差也一定下降吗？</p>
          <DerivationNotes id="D8"/>
          <PhysicsGuidedInversionSandbox preset={inverse.preset} onResultChange={onInv}/>
          {inverse.bar}
          <TransferQuestion topic="blind"/>
          <p>训练区吻合、盲区误差和功率积分是三项不同的检查。这里可以用模拟真值核对。实际测量要留出验证点。接下来把归一化方向图变成以各向同性天线为参照的增益。</p>
        </section>

        {/* ================= §8.6 VNA Calibration, Gain Measurement & Uncertainty ================= */}
        <section className="sec" id="s8-6">
          <InquiryLesson id="8.6" />

          <p>只测一次接收功率，发射功率、路径损耗和接收天线增益都混在同一个数里。在原位换上已知增益的标准喇叭，保持距离、极化和链路不变，两次功率相除，共同因素就消掉了。以分贝计，这一步变成相减。</p>
          <p>先按「复位比较」。两次都加 6 dB，待测与标准的差值还是 −2.4 dB。只给待测加 1 dB，又会怎样？把偏差撤掉，开关失配修正，记下两次增益。没有标准喇叭时，三副互易天线两两配对也能解出三个增益。</p>
          <DerivationNotes id="D9"/>
          <S7GainBench preset={gain.preset} dutMag={seven.live?.dutMag??book.saved.gain?.dutMag??.3} onSnapshot={gain.snap}/>
          {gain.bar}
          <TransferQuestion topic="gain"/>
          <MicroCheckGroup section="8.6" checks={checksBySec('8.6')} completedIds={completedMap} onComplete={handleCheckComplete}/>
          <p>刚才修正失配用的反射系数，究竟在电缆哪一端测得？</p>
        </section>
        <section className="sec section-anchor" id="vna-lab">
          <InquiryLesson id="8.7"/>
          <p>向天线送一束波，反射波要走回来。单程损耗 2 dB 的电缆让回波多衰减 4 dB，仪器端读到 14 dB，天线端却只有 10 dB。现在把校准参考面移到电缆末端。</p>
          <p>矢量网络分析仪（VNA）还有泄漏、跟踪误差和源端再反射。要解出三个复数，就在同一参考面接入短路、开路、匹配负载三个已知反射系数的标准件，完成 SOL 校准。</p>
          <DerivationNotes id="D7">
            <DerivationTheater
              spec={CH08_DERIVATIONS.D7}
              onSyncSandbox={handleSyncSandbox}
              onCheckpointPass={handleDerivCheckpoint}
            />
          </DerivationNotes>
          <p>先点「只接单程损耗 2 dB 的电缆」，再做 SOL。随后「恢复三项误差」，完成一次 SOL，对照 8.6 的失配修正。弯折电缆后保持不动，再校准一次，哪一个数回到了原值？</p>
          <S7VnaCalBench preset={seven.preset} onSnapshot={seven.snap}/>
          {seven.bar}
          <TransferQuestion topic="reference"/>
          <WhatIfStrip items={CH08_WHAT_IF.slice(5)} onApply={handleSyncSandbox}/>
          <p>把校准后的端口读数与 8.6 增益比较台假定的 |Γ| 对照，检查失配修正是否可信。单端口 SOL 只解决这个参考面的反射测量，传输系数还需双端口校准，两路消息能否分开更要测空中信道。</p>
          <MisconceptionCard item={CH08_MISCONCEPTIONS[7]} onTryPreset={handleSyncSandbox} />

          <MicroCheckGroup
            section="8.7"
            checks={checksBySec('8.7')}
            completedIds={completedMap}
            onComplete={handleCheckComplete}
          />
        </section>

        {/* ================= §8.8 Open Engineering Workshop ================= */}
        <section className="sec" id="s8-w">
          <InquiryLesson id="8.8" />

          <p>回到开篇那部手机。设计人员说两端口匹配良好，测试人员说增益又高了 0.2 dB。这里另做了两次增益比较，每次的标准不确定度都取 0.30 dB。误差独立时，差值的标准不确定度约 0.424 dB，按两倍取区间，零仍在里面。若两次只共用同一副标准天线，摆位却各做一次，能把所有误差都算作完全相关吗？</p>
          <DerivationNotes id="D10"/>
          <TransferQuestion topic="proof"/>
          <Ch08Workshop onAudit={setAudit} book={book} preset={plan.preset} onSnapshot={plan.snap}
            current={{S1:one.live,S2:two.live,S4:four.live,S5:five.live,S6:six.live}}
            onChallengeScore={handleChallengeScore} />
          {plan.bar}
          <MisconceptionCard item={CH08_MISCONCEPTIONS[8]} onTryPreset={handleSyncSandbox}/>
          <LabExportToolbar
            report={{
              labId: 'ch08',
              chapterNum: 8,
              sectionLabel: '8.8',
              labTitle: '天线验证计划与本章实验记录',
              scenarioName: `${plan.live?.caseId??'W1'} · ${plan.live?.cemMethod??'FDTD'} · ${plan.live?.testRange??'spherical_nf'}`,
              objective: '分开核对端口、辐射与信道证据。附录列出近场聚焦和反演实验的当前读数。',
              formulaTex: 'R_{\\mathrm{ff}} = \\frac{2D^2}{\\lambda},\\qquad \\hat{\\boldsymbol{w}} = \\left(\\tfrac{1}{M}\\boldsymbol{A}^{\\mathrm{H}}\\boldsymbol{A}+\\lambda_{\\mathrm{reg}}\\boldsymbol{I}\\right)^{-1}\\tfrac{1}{M}\\boldsymbol{A}^{\\mathrm{H}}\\boldsymbol{y}',
              parameters: [
                {name:'方案频率',symbolTex:'f_0',value:String(activeCase.freqGhz),unit:'GHz'},
                {name:'方案最大尺寸',symbolTex:'D_0',value:String(activeCase.daM),unit:'m'},
                {name:'计划网格密度',symbolTex:'N',value:String(plan.live?.nLambda??20),unit:'格/波长'},
                {name:'计划总效率',symbolTex:'\\eta',value:((plan.live?.efficiency??.35)*100).toFixed(1),unit:'%'},
                { name: '聚焦实验频率', symbolTex: 'f', value: (nfLive?.params.freqGhz ?? 28).toFixed(1), unit: 'GHz' },
                {
                  name: `阵列口径（${nfLive?.params.nElements ?? 64} 元）`,
                  symbolTex: 'D',
                  value: (nfLive?.apertureM ?? 0.337).toFixed(3),
                  unit: 'm',
                },
                {
                  name: '反演观测信噪比',
                  symbolTex: '\\mathrm{SNR}',
                  value:
                    invLive && !Number.isFinite(invLive.params.snrDb)
                      ? '∞'
                      : (invLive?.params.snrDb ?? 20).toFixed(1),
                  unit: 'dB',
                },
                {
                  name: 'Tikhonov 正则化参数',
                  symbolTex: '\\lambda_{\\mathrm{reg}}',
                  value: (invLive ? Math.pow(10, invLive.params.log10LambdaReg) : 0.01).toExponential(1),
                  unit: '—',
                },
              ],
              metrics: [
                {name:'方案合成标准不确定度',symbolTex:'u_c',value:reportAudit.uncertainty.toFixed(3),unit:'dB',status:'info'},
                ...(phone ? [
                  {name:'S2 参照总效率',symbolTex:'\\eta',value:(100*phone.eta).toFixed(2),unit:'%',status:'info' as const},
                  {name:'S2 方向图 ECC',symbolTex:'\\rho_e',value:phone.ecc.toFixed(4),unit:'—',status:'info' as const},
                ]:[]),
                ...(link?[{name:'S1 第二路贡献',symbolTex:'C_2',value:link.contribution.toFixed(3),unit:'bit/s/Hz',status:'info' as const,note:link.message}]:[]),
                {
                  name: '聚焦实验远场距离',
                  symbolTex: 'R_{\\mathrm{ff}}',
                  value: (nfLive?.fraunhoferDistM ?? 21.25).toFixed(2),
                  unit: 'm',
                  status: 'info',
                  note: nfLive?.zoneLabel ?? '室内常规暗室需采用紧缩场或平面近场扫描',
                },
                {
                  name: `${(nfLive?.params.focalRangeM ?? 2.0).toFixed(1)} m 处平面波失配损耗`,
                  symbolTex: '\\Delta G_{\\mathrm{ff}}',
                  value: (nfLive?.farFieldLossDb ?? -7.7).toFixed(2),
                  unit: 'dB',
                  status: (nfLive?.farFieldLossDb ?? -7.7) < -1 ? 'warn' : 'pass',
                  note:
                    (nfLive?.farFieldLossDb ?? -7.7) < -1
                      ? '核对球面聚焦权值'
                      : '本位置平面波失配较小',
                },
                {
                  name: '反演功率积分比',
                  symbolTex: '\\hat{P}_{\\mathrm{rad}}/P_{\\mathrm{true}}',
                  value: (invLive?.physicsMetrics.powerRatio ?? 1.0).toFixed(3),
                  unit: '—',
                  status: invLive?.physicsMetrics.powerViolation ? 'warn' : 'pass',
                  note: invLive
                    ? `盲区均方根误差相对多项式${invLive.extrapRmseReductionPct>=0?'降低':'升高'} ${Math.abs(invLive.extrapRmseReductionPct).toFixed(1)}%`
                    : '待核对盲区误差',
                },
              ],
              numericParams: {
                planFreqGhz:activeCase.freqGhz, planSizeM:activeCase.daM, uncertaintyDb:reportAudit.uncertainty,
                ...(phone ? {spacingMm:phone.mm,eta:phone.eta,ecc:phone.ecc}:{}),
                ...(link ? {sigma2:link.second,secondBpsHz:link.contribution}:{}),
                freqGhz: Number((nfLive?.params.freqGhz ?? 28).toFixed(2)),
                apertureM: Number((nfLive?.apertureM ?? 0.337).toFixed(4)),
                snrDb:
                  invLive && Number.isFinite(invLive.params.snrDb)
                    ? invLive.params.snrDb
                    : 20,
                lambdaReg: invLive ? Math.pow(10, invLive.params.log10LambdaReg) : 0.01,
              },
              conclusionNotes: [
                ...reportAudit.notes,
                ...Object.entries(book.captions).filter(([k])=>k!=='plan').map(([k,v])=>names[k as Lab]+'　'+v),
                '双振子与瞬时信道是分开的教学算例。整机需要实测效率、嵌入式方向图和多个场景的导频响应。',
                '聚焦与反演读数仅作扩展实验对照。验证方案和待查项请同时导出本节计划书。',
              ],
            }}
          />
        </section>

        {/* ================= 8.R Review & Antenna Volume Finale ================= */}
        <section className="sec" id="s8-r">
          <ChapterExperiment id="8.9" />

          <TransferQuestion/>
          <p>从第 1 章的振荡电流到第 7 章的手机边框，我们一直在问，怎样把能量送出去、送到哪里、能接回多少。现在又多了一问，收到的几份读数究竟能分辨多少条消息？</p>
          <Ch08KnowledgeGraph onJumpSection={scrollToEl} onSelectChapter={onSelectChapter} />
          <p>把同一部手机从电梯带到街角。沿用双振子的 3.5 GHz。保持发射功率和手机朝向不变，走半个波长，约 4.3 cm，接收读数却可能大变。墙面的反射有时能提供新的来向，有时又让信号相消。<button type="button" className="ibtn" onClick={()=>onSelectChapter(9)}>进入第九章，沿传播路径寻找原因 →</button></p>
        </section>
      </main>

      {/* ---------- Kernel Peek Drawer ---------- */}
      {kernelOpen && (
        <div
          className="drawer-mask"
          role="dialog"
          aria-modal="true"
          aria-label="MIMO 与现代天线计算引擎状态"
          onClick={() => setKernelOpen(false)}
        >
          <div className="drawer" onClick={(e) => e.stopPropagation()}>
            <div className="drawer-h">
              <div>
                <div style={{ fontSize: 14, fontWeight: 600 }}>现代天线与 MIMO 计算引擎实时核验面板</div>
                <div style={{ fontSize: 11.5, color: 'var(--c-ink3)' }}>
                  纯 TypeScript 双精度确定性计算引擎 · 50 项标准数值基准测试通过
                </div>
              </div>
              <button type="button" className="ibtn sq" onClick={() => setKernelOpen(false)} aria-label="关闭基准校验面板">
                <X size={15} />
              </button>
            </div>
            <div className="drawer-b" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              <div className="ro">
                <div className="ro-k">铁律 1 · MIMO 双算法核验 (I₂ @ 20 dB)</div>
                <div className="ro-v num" style={{ fontSize: 13 }}>
                  SVD = {kernelSnap.cI2.capacityBpsHz.toFixed(6)} · det = {kernelSnap.cI2.capacityDetBpsHz.toFixed(6)} bit/s/Hz
                </div>
              </div>
              <div className="ro">
                <div className="ro-k">铁律 1 · 有耗 ECC 分歧 (d=0.1λ, 30 Ω)</div>
                <div className="ro-v num" style={{ fontSize: 13, color: 'var(--c-warn)' }}>
                  S 参数法 = {kernelSnap.eccS.toFixed(3)} ≠ 3D 方向图积分 = {kernelSnap.eccP.toFixed(3)}
                </div>
              </div>
              <div className="ro">
                <div className="ro-k">铁律 2 · 1D Yee FDTD 色散基准 (N_λ=10, S=0.5)</div>
                <div className="ro-v num" style={{ fontSize: 13 }}>
                  ṽ_p / c = {kernelSnap.disp10.vpOverC.toFixed(5)} · 20λ 相位误差 = {kernelSnap.disp10.phaseErrDegOverDist.toFixed(1)}°
                </div>
              </div>
              <div className="ro">
                <div className="ro-k">铁律 4 · 暗室基准 (1.2 m @ 12 GHz)</div>
                <div className="ro-v num" style={{ fontSize: 13 }}>
                  2D²/λ = {kernelSnap.rff12.toFixed(2)} m · −30 dB 副瓣静区门槛 = {kernelSnap.reqRefl30.toFixed(2)} dB
                </div>
              </div>
              <div className="ro">
                <div className="ro-k">G-13 VNA 默认误差盒</div>
                <div className="ro-v num" style={{ fontSize: 12 }}>
                  e₀₀ = {DEFAULT_VNA_ERRORS.e00[0]}+j{DEFAULT_VNA_ERRORS.e00[1]} · e₁₁ = {DEFAULT_VNA_ERRORS.e11[0]}{DEFAULT_VNA_ERRORS.e11[1]}j
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
      </MathProse>
  );
}
