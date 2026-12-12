import { ChapterNavControl } from '../publication/ChapterNavControl.tsx';
import { AntennaShowcasePlate } from '../components/AntennaShowcasePlate.tsx';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { CheckCircle2, Cpu, Moon, Sun, X } from 'lucide-react';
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
import { S0AntennaLife } from '../components/ch08/S0AntennaLife.tsx';
import { ChapterHeroStage } from '../components/hero3d/ChapterHeroStage.tsx';
import { S1MimoPipes, S1Preset } from '../components/ch08/S1MimoPipes.tsx';
import { S2CouplingEccBench, S2Preset } from '../components/ch08/S2CouplingEccBench.tsx';
import { S3AdaptiveBeamBench, S3Preset } from '../components/ch08/S3AdaptiveBeamBench.tsx';
import { S4CemLab, S4Preset } from '../components/ch08/S4CemLab.tsx';
import { S5AnechoicChamber, S5Preset } from '../components/ch08/S5AnechoicChamber.tsx';
import { S6NearFieldTransform, S6Preset } from '../components/ch08/S6NearFieldTransform.tsx';
import { S7VnaCalBench } from '../components/ch08/S7VnaCalBench.tsx';
import { Ch08Workshop } from '../components/ch08/Ch08Workshop.tsx';
import { NearFieldFocusingSandbox } from '../components/NearFieldFocusingSandbox.tsx';
import { PhysicsGuidedInversionSandbox } from '../components/PhysicsGuidedInversionSandbox.tsx';
import type { NearFieldFocusingResult } from '../kernel/frontier6g/nearFieldFocusing.ts';
import type { ArrayInversionResult } from '../kernel/aiPhysics/arrayInversion.ts';
import { LabExportToolbar } from '../components/LabExportToolbar.tsx';
import { Ch08KnowledgeGraph } from '../components/ch08/Ch08KnowledgeGraph.tsx';
import { MathProse } from '../components/RichText.tsx';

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

function scrollToEl(id: string) {
  const el = document.getElementById(id);
  if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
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

  // External preset sync channels for S1 - S6
  const [s1Preset, setS1Preset] = useState<S1Preset | null>(null);
  const [s2Preset, setS2Preset] = useState<S2Preset | null>(null);
  const [s3Preset, setS3Preset] = useState<S3Preset | null>(null);
  const [s4Preset, setS4Preset] = useState<S4Preset | null>(null);
  const [s5Preset, setS5Preset] = useState<S5Preset | null>(null);
  const [s6Preset, setS6Preset] = useState<S6Preset | null>(null);
  const [nfLive, setNfLive] = useState<NearFieldFocusingResult | null>(null);
  const [invLive, setInvLive] = useState<ArrayInversionResult | null>(null);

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

  const handleGateG1Pass = useCallback(() => markGatePassed('G1'), [markGatePassed]);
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
      setS1Preset({ ...(preset as S1Preset), _nonce: nonce });
      if (shouldScroll) scrollToEl('sb-s1');
    } else if (sandboxId === 'S2') {
      setS2Preset({ ...(preset as S2Preset), _nonce: nonce });
      if (shouldScroll) scrollToEl('sb-s2');
    } else if (sandboxId === 'S3') {
      setS3Preset({ ...(preset as S3Preset), _nonce: nonce });
      if (shouldScroll) scrollToEl('sb-s3');
    } else if (sandboxId === 'S4') {
      setS4Preset({ ...(preset as S4Preset), _nonce: nonce });
      if (shouldScroll) scrollToEl('sb-s4');
    } else if (sandboxId === 'S5') {
      setS5Preset({ ...(preset as S5Preset), _nonce: nonce });
      if (shouldScroll) scrollToEl('sb-s5');
    } else if (sandboxId === 'S6') {
      setS6Preset({ ...(preset as S6Preset), _nonce: nonce });
      if (shouldScroll) scrollToEl('sb-s6');
    } else if (sandboxId === 'S7') {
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
    const reqRefl30 = requiredReflectivityForSllDb(30, 1.0);
    return { cI2, lossy, eccS, eccP, disp10, rff12, reqRefl30 };
  }, []);

  const checksBySec = (sec: string) => CH08_MICRO_CHECKS.filter((c) => c.section === sec);

  return (
    <MathProse>
    <div id="top">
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

        <div className="capsule" title="交互预测与随堂自测完成进度">
          <b>进度</b>
          预测 {progress.passedGates.length}/3 · 自测 {progress.completedChecks.length}/{CH08_MICRO_CHECKS.length}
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
          <div className="kicker">第 8 章 · 上篇总结 · 约 55 分钟</div>
          <h1>
            现代天线工程：
            <br />
            MIMO、仿真与微波暗室
          </h1>
          <p className="lead">
            前七章系统建立了天线分析与设计的理论体系，涵盖麦克斯韦方程组辐射机理、基本振子、阵列综合以及口径与微带天线。
            但工程师把图纸变成手机或基站里的真东西，还要跨过三道坎——<strong>多根天线挤在一起时的互耦与信道自由度</strong>、
            <strong>解析公式失效后的全波电磁仿真</strong>，以及<strong>把它放进微波暗室、用带不确定度的实测数字验收</strong>。
          </p>

          {/* Hero Live Visual S0 */}
          <ChapterHeroStage
            stageId="ch08"
            legacyLabel="2D 天线工程视图"
            legacyView={<S0AntennaLife onJumpSection={scrollToEl} />}
          />

          {/* Three-Question Learning Contract */}
          <div className="contract" style={{ marginTop: 22 }}>
            <div className="contract-h">本章将系统回答以下三个核心工程问题</div>
            <div className="contract-grid">
              <div className={`contract-item${g1Passed ? ' done' : ''}`}>
                <span className="num">01</span>
                <div>
                  <strong>多天线什么时候真能提速？</strong>
                  <p>为什么纯视距里加天线只多 3 dB 阵列增益，而两根靠太近的振子往往先死在总效率而不是 ECC？</p>
                </div>
                {g1Passed && <CheckCircle2 size={16} className="c-ok" />}
              </div>
              <div className={`contract-item${g3Passed ? ' done' : ''}`}>
                <span className="num">02</span>
                <div>
                  <strong>仿真出来的漂亮曲线能信几分？</strong>
                  <p>MoM、FEM、FDTD 各该在什么时候掏出来？步长超过 CFL 为什么不是变糊而是直接指数爆炸？</p>
                </div>
                {g3Passed && <CheckCircle2 size={16} className="c-ok" />}
              </div>
              <div className={`contract-item${progress.completedChecks.length >= 12 ? ' done' : ''}`}>
                <span className="num">03</span>
                <div>
                  <strong>暗室和 VNA 怎么证明你没测错？</strong>
                  <p>1.2 米碟形天线远场要 115 米怎么办？未校准读数为什么不能发报告，不确定度又该怎么合成？</p>
                </div>
                {progress.completedChecks.length >= 12 && <CheckCircle2 size={16} className="c-ok" />}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ---------- Main Editorial Column ---------- */}
      <main className="page">
        {/* ================= §8.1 MIMO & ECC ================= */}
        <section className="sec" id="s8-1">
          <div className="sec-h">
            <span className="sec-num num" data-l="multi">8.1</span>
            <div>
              <h2>MIMO 与空间自由度：分集、复用、端口隔离度与 ECC</h2>
              <div className="sec-meta">
                <span>主线：多天线</span>
                <span>约 12 分钟</span>
                <span className="echo-pill">↩ 4.4 互阻抗</span>
                <span className="echo-pill">↩ 3.4 S 参数</span>
              </div>
            </div>
          </div>

          <p>
            无线频谱像市中心的土地一样昂贵，发射功率又受到终端功耗与法规上限的严格约束。想要在不加带宽、不加总功率的前提下成倍拉高吞吐率，
            工程师把目光转向了第三个维度——<strong>空间</strong>。当发射端装上 <Formula tex="N_t" /> 根天线、接收端装上{' '}
            <Formula tex="N_r" /> 根天线时，空间不再只是一根细管，而是一张由复信道矩阵 <Formula tex="\T{H}{\mathbf H}\in\mathbb C^{N_r\times N_t}" />{' '}
            描述的传播网络。
          </p>

          <p>
            但多装天线并不自动等于成倍提速。把多天线带来的好处拆开，一共有三笔完全不同的账：
            <strong>阵列增益</strong>（相干叠加抬高平均信噪比）、<strong>分集增益</strong>（多条独立衰落支路避免多路信号同时陷入深衰落），以及
            <strong>空间复用增益</strong>（同时跑多条互不串扰的数据流）。能不能跑出多条并行流，唯一裁判是信道矩阵{' '}
            <Formula tex="\mathbf H" /> 的奇异值分布。
          </p>

          <AntennaShowcasePlate antennaId="massive-mimo" />

          <DerivationTheater
            spec={CH08_DERIVATIONS.D1}
            onSyncSandbox={handleSyncSandbox}
            onCheckpointPass={handleDerivCheckpoint}
          />

          <S1MimoPipes preset={s1Preset} />

          <MisconceptionCard item={CH08_MISCONCEPTIONS[0]} onTryPreset={handleSyncSandbox} />

          <h3>两根天线挤进手机壳：互耦、效率与包络相关系数 ECC</h3>
          <p>
            基站塔顶有几米宽的空间，但智能手机底边往往只留给工程师 15 到 20 毫米。把两根半波振子往一块儿推，
            <span className="echo-pill" style={{ margin: '0 4px' }}>↩ 4.4 互阻抗</span>立刻登场：
            端口 1 送进去的功率，一部分反射回来（<Formula tex="|S_{11}|^2" />），还有一大块直接窜进端口 2 的 50 Ω 负载白白发热（
            <Formula tex="|S_{21}|^2" />）。剩下的才真正辐射到空间里。
          </p>
          <p>
            与此同时，两根天线收到的随机散射信号有多“像”，用<strong>包络相关系数</strong> <Formula tex="\T{rho}{\rho_e}" />（ECC）来衡量。
            工程里最容易踩的坑，是直接拿 VNA 测出的 S 参数公式算 ECC，却忘了它背后藏着一条极其苛刻的假设 <strong>A2（无耗天线）</strong>——
            一旦天线效率低（有欧姆或介质损耗），损耗会把端口之间的耦合能量烧掉，让 <Formula tex="|S_{21}|" /> 显得很漂亮，
            S 参数法就会报出虚假的极低 ECC！在下面 S2 实验台里点一下“一键复现 M3”，直观对比 <strong>0.011 与 0.525</strong> 之间的显著偏差。
          </p>

          <DerivationTheater
            spec={CH08_DERIVATIONS.D2}
            onSyncSandbox={handleSyncSandbox}
            onCheckpointPass={handleDerivCheckpoint}
          />

          <S2CouplingEccBench preset={s2Preset} onGateG1Pass={handleGateG1Pass} />

          <GateCard
            id="G1"
            title="给 3.5 GHz 手机找到最小间距，并判断瓶颈在哪"
            task="在 S2 中保持无耗（R_loss = 0 Ω）与共轭匹配，拖动间距 d/λ，找出同时满足 ECC ≤ 0.1 且总辐射效率 η_tot ≥ 80% 的最小间距（约 0.20λ，对应 3.5 GHz 下 17.1 mm）。"
            passed={g1Passed}
            statusChips={[
              { label: '目标 ECC ≤ 0.10（0.144λ 过线）', ok: g1Passed },
              { label: '目标 η_tot ≥ 80%（0.199λ 过线）', ok: g1Passed },
              { label: g1Passed ? '已定位瓶颈：效率先于 ECC 触线' : '拖动 S2 间距至 ~0.20λ', ok: g1Passed },
            ]}
            hintText="把 R_loss 设为 0 Ω、匹配选共轭匹配，然后将 d/λ 调到 0.195λ – 0.215λ 区间内。"
            passMessage="完美！你会发现 ECC 在 0.144λ 就已轻松达标，真正卡住手机天线间距的是总效率 η_tot（直到 0.199λ 才跨过 80%）。"
            extraAction={{
              label: '再试一次：打开 30 Ω 损耗验证 M3',
              onClick: () => handleSyncSandbox('S2', { dLambda: 0.1, lossOhm: 30 }),
            }}
          />

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(290px, 1fr))', gap: 14, margin: '16px 0' }}>
            <MisconceptionCard item={CH08_MISCONCEPTIONS[1]} onTryPreset={handleSyncSandbox} />
            <MisconceptionCard item={CH08_MISCONCEPTIONS[2]} onTryPreset={handleSyncSandbox} />
          </div>

          <h3>6G 前沿延伸：超大规模阵列（XL-MIMO）与近场球面波束聚焦</h3>
          <p>
            当 5G/6G 将工作频段推向毫米波与太赫兹、同时把基站阵列扩充到数十乃至上百个阵元时，第 2 章建立的夫琅禾费远场边界{' '}
            <Formula tex="R_{\mathrm{ff}} = 2D^2/\lambda" /> 不再是几厘米，而是骤然膨胀到二三十米甚至上百米——室内外用户几乎全部落在<strong>辐射近场（菲涅耳区）</strong>内。
            此时球面波阵面的二次弯曲相位不可再忽略：一方面，继续使用传统远场平面波权值会造成严重的失焦增益塌陷；另一方面，利用精确球面波相位共轭却可以把能量汇聚到三维空间的特定焦点{' '}
            <Formula tex="(r_0, \theta_0)" />，首次在同一方向角上按“距离”区分不同用户。
          </p>

          <NearFieldFocusingSandbox onResultChange={setNfLive} />

          <MicroCheckGroup
            section="8.1"
            checks={checksBySec('8.1')}
            completedIds={completedMap}
            onComplete={handleCheckComplete}
          />
        </section>

        {/* ================= §8.2 Adaptive Arrays ================= */}
        <section className="sec" id="s8-2">
          <div className="sec-h">
            <span className="sec-num num" data-l="multi">8.2</span>
            <div>
              <h2>自适应阵列与智能波束成形入门（MVDR 与 LMS）</h2>
              <div className="sec-meta">
                <span>主线：多天线</span>
                <span>约 8 分钟</span>
                <span className="echo-pill">↩ 5.11 零陷控制</span>
              </div>
            </div>
          </div>

          <p>
            在第 5 章里，如果我们提前知道干扰躲在 <Formula tex="30^\circ" />，可以用零点投影手动画出一个深零陷。
            在实际雷达对抗与移动通信环境中，干扰来向往往未知且随时间变化。<strong>自适应阵列</strong>通过实时处理接收数据解决这一问题：
            直接从接收天线阵列的数据快照里算出协方差矩阵 <Formula tex="\mathbf R = E[\mathbf x\mathbf x^H]" />，
            在保持期望信号方向增益恒为 1 的约束条件下，使阵列总输出功率最小化——能量最强的干扰方向就会自动被压出深达几十 dB 的零陷。
          </p>

          <p>
            这就是 <strong>MVDR（Capon）最小方差无失真响应</strong>算法。如果实时求矩阵逆代价太高，
            还可以用<strong>最小均方（LMS）</strong>梯度迭代逐步摸向最优权值——但这时你会立刻撞上一道数值墙：
            步长 <Formula tex="\T{mu}{\mu}" /> 太大，权值直接爆炸；干扰太强，特征值分散 <Formula tex="\lambda_{\max}/\lambda_{\min}" /> 显著上升，
            又会把步长压得极细，让弱方向收敛慢如蜗牛。
          </p>

          <DerivationTheater
            spec={CH08_DERIVATIONS.D3}
            onSyncSandbox={handleSyncSandbox}
            onCheckpointPass={handleDerivCheckpoint}
          />

          <S3AdaptiveBeamBench preset={s3Preset} onGateG2Pass={handleGateG2Pass} />

          <GateCard
            id="G2"
            title="调节 LMS 自适应步长：在强干扰下使输出 SINR 达到 5.8 dB 以上"
            task="在 S3 中把算法切换到 LMS 迭代（8 元阵，30° 处存在 20 dB 干扰），反复调节步长 μ：先看它超过 2/λ_max 时如何发散，再把它压回安全区，使第 800–1000 步平均 SINR ≥ 5.8 dB。"
            passed={g2Passed}
            statusChips={[
              { label: '模式：LMS 迭代', ok: g2Passed },
              { label: '目标：不发散且稳态 SINR ≥ 5.8 dB', ok: g2Passed },
            ]}
            hintText="在 S3 选择「LMS 迭代」，将步长 μ 滑到绿色安全线 2/(3 tr R) 附近（约 2×10⁻⁴ 到 5×10⁻⁴）。"
            passMessage="调活了！你刚刚亲历了工程里最经典的折中：理论均值界 2/λ_max 并不能保证稳定，受梯度噪声拖累，实际安全步长要比它再低 3–10 倍。"
          />

          <MisconceptionCard item={CH08_MISCONCEPTIONS[3]} onTryPreset={handleSyncSandbox} />

          <WhatIfStrip items={CH08_WHAT_IF.slice(0, 3)} onApply={handleSyncSandbox} />

          <MicroCheckGroup
            section="8.2"
            checks={checksBySec('8.2')}
            completedIds={completedMap}
            onComplete={handleCheckComplete}
          />
        </section>

        {/* ================= §8.3 CEM Selection & FDTD ================= */}
        <section className="sec" id="s8-3">
          <div className="sec-h">
            <span className="sec-num num" data-l="simulate">8.3</span>
            <div>
              <h2>计算电磁学选型指南：MoM、FEM、FDTD 与网格收敛</h2>
              <div className="sec-meta">
                <span>主线：仿真</span>
                <span>约 9 分钟</span>
                <span className="echo-pill">↩ 1.1 麦克斯韦方程耦合</span>
                <span className="echo-pill">↩ 7.6 整机封装</span>
              </div>
            </div>
          </div>

          <p>
            只要给振子套上一层塑料手机壳、旁边塞块锂电池、再握上一只人手，所有解析公式就全部罢工。
            此时必须请出<strong>全波计算电磁学（CEM）</strong>。商业软件图标再花哨，底层绝大多数都站在三大数值支柱上：
            <strong>矩量法（MoM）</strong>只离散导体表面，适合开放空间电大金属；
            <strong>有限元（FEM）</strong>用四面体贴体网格包住体积，擅长精细介质与高 Q 谐振；
            <strong>时域有限差分（FDTD）</strong>把麦克斯韦旋度方程直接搬进时空蛙跳网格，无须求矩阵逆，一次脉冲就能扫出超宽带，且天然擅长非均匀人体组织。
          </p>

          <p>
            但数值网格不是真空！在 FDTD 里，时间步 <Formula tex="\Delta t" /> 必须严格受控于 <strong>CFL 稳定条件</strong>（一维{' '}
            <Formula tex="S \le 1" />，三维立方网格 <Formula tex="S \le 1/\sqrt{3}\approx 0.5774" />），否则不是“精度变差点”，
            而是场值指数级爆炸。即便在稳定区内，粗网格上的波速也会比真空慢（<strong>数值色散</strong>），传播 20 个波长后足以让相位错掉一整圈。
          </p>

          <DerivationTheater
            spec={CH08_DERIVATIONS.D4}
            onSyncSandbox={handleSyncSandbox}
            onCheckpointPass={handleDerivCheckpoint}
          />

          <S4CemLab preset={s4Preset} onGateG3Pass={handleGateG3Pass} />

          <GateCard
            id="G3"
            title="给 FDTD 网格做一次相位收敛达标实验"
            task="在 S4 标签 ②「一维 FDTD 真实网格」中，保持库朗数 S = 0.50，加密网格数 N_λ，使电磁波传播 20 个波长后的累积相位误差压缩到 10° 以内（N_λ ≈ 32）。"
            passed={g3Passed}
            statusChips={[
              { label: '库朗数 S = 0.50', ok: g3Passed },
              { label: '传播 20λ 相位误差 < 10°（N_λ ≥ 30）', ok: g3Passed },
            ]}
            hintText="切到 S4 标签 ②，保持 S = 0.50，把 N_λ 拉到 30–34 之间（或直接点「λ/32 · S = 0.5」快捷按钮）。"
            passMessage="已达标！λ/10 网格仅满足基本稳定要求，传播 20λ 后累积相位滞后已达 93°；加密至 λ/30 以上方可使远距离相位误差控制在 10° 以内。"
          />

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(290px, 1fr))', gap: 14, margin: '16px 0' }}>
            <MisconceptionCard item={CH08_MISCONCEPTIONS[4]} onTryPreset={handleSyncSandbox} />
            <MisconceptionCard item={CH08_MISCONCEPTIONS[5]} onTryPreset={handleSyncSandbox} />
          </div>

          <MicroCheckGroup
            section="8.3"
            checks={checksBySec('8.3')}
            completedIds={completedMap}
            onComplete={handleCheckComplete}
          />
        </section>

        {/* ================= §8.4 Anechoic Chamber, CATR & Near-Field ================= */}
        <section className="sec" id="s8-4">
          <div className="sec-h">
            <span className="sec-num num" data-l="measure">8.4</span>
            <div>
              <h2>天线测量原理：暗室、远场、紧缩场与近场扫描</h2>
              <div className="sec-meta">
                <span>主线：测量</span>
                <span>约 9 分钟</span>
                <span className="echo-pill">↩ 2.3 / 5.1 远场 2D²/λ</span>
                <span className="echo-pill">↩ 6.2 傅里叶对偶</span>
                <span className="echo-pill">↩ 6.4 抛物反射面</span>
              </div>
            </div>
          </div>

          <p>
            仿真再漂亮，没有进过暗室的天线都不算交货。一间微波暗室的核心使命只有两件：
            第一，利用壁面铺设的吸波材料吸收反射波，造出一块接近自由空间的<strong>静区</strong>；
            第二，把发射源推得足够远，让球面波到达待测天线口径时弯得足够平——这就是第 2 章与第 5 章埋下的{' '}
            <Formula tex="R \ge 2D_a^2/\lambda" />（边缘相位差不超过 <Formula tex="22.5^\circ" />）。
          </p>

          <p>
            可是当口径大、频率高时（比如 12 GHz 的 1.2 米碟形天线），远场距离瞬间飙到 <strong>115.3 米</strong>——
            谁也建不起 120 米长的全吸波室内暗室。工程师于是发明了两条极具想象力的出路：
            <strong>紧缩场（CATR）</strong>借用第 6 章的抛物反射面，在几米内把球面波直接拍成平面波；
            <strong>平面近场扫描</strong>则在离口径仅 3–5 个波长的地方，按 <Formula tex="\Delta \le \lambda/2" /> 测出一张复电场矩阵，
            再借用第 6 章的二维傅里叶对偶直接算出远场方向图！
          </p>

          <AntennaShowcasePlate antennaId="anechoic-chamber" />

          <DerivationTheater
            spec={CH08_DERIVATIONS.D5}
            onSyncSandbox={handleSyncSandbox}
            onCheckpointPass={handleDerivCheckpoint}
          />

          <S5AnechoicChamber
            preset={s5Preset}
            onJumpNearField={() => scrollToEl('sb-s6')}
          />

          <MisconceptionCard item={CH08_MISCONCEPTIONS[6]} onTryPreset={handleSyncSandbox} />

          <h3>离口径只有几个波长：平面近场扫描与 2D FFT 变换</h3>
          <DerivationTheater
            spec={CH08_DERIVATIONS.D6}
            onSyncSandbox={handleSyncSandbox}
            onCheckpointPass={handleDerivCheckpoint}
          />

          <S6NearFieldTransform preset={s6Preset} />

          <MisconceptionCard item={CH08_MISCONCEPTIONS[7]} onTryPreset={handleSyncSandbox} />

          <WhatIfStrip items={CH08_WHAT_IF.slice(3, 6)} onApply={handleSyncSandbox} />

          <MicroCheckGroup
            section="8.4"
            checks={checksBySec('8.4')}
            completedIds={completedMap}
            onComplete={handleCheckComplete}
          />
        </section>

        {/* ================= §8.4b AI-Era Physics-Guided Inversion ================= */}
        <section className="sec" id="s8-4b">
          <div className="sec-h">
            <span className="sec-num num" data-l="simulate">8.4b</span>
            <div>
              <h2>AI 时代的电磁代理模型：为什么物理先验与正则化不可替代？</h2>
              <div className="sec-meta">
                <span>主线：仿真与反演</span>
                <span>约 8 分钟</span>
                <span className="echo-pill">↩ 5.2 空间采样阵流形</span>
                <span className="echo-pill">↩ T7 物理约束反演</span>
              </div>
            </div>
          </div>

          <p>
            随着人工智能与神经网络代理模型（Surrogate Model）广泛进入天线优化与暗室快速测试，一个直击本质的问题摆在每位电子信息工程师面前：
            <strong>如果只靠少量稀疏采样数据去训练一个“纯数据驱动黑箱”，会发生什么？</strong>
            当暗室扫描窗口受限于机械转台或遮挡（仅测得 <Formula tex="[-\theta_{\mathrm{obs}}, +\theta_{\mathrm{obs}}]" /> 内的含噪数据）时，
            无约束的高阶多项式或黑箱代理模型往往在训练角域内拟合得极为漂亮，一旦跨入未测盲区外推便剧烈发散，甚至给出超过主瓣 <Formula tex="+6\,\mathrm{dB}" />、公然违背总辐射功率守恒的伪峰值。
          </p>

          <p>
            相反，若将第 5 章麦克斯韦空间采样导出的<strong>阵列流形矩阵</strong> <Formula tex="\boldsymbol{A}" /> 作为物理先验硬约束嵌入反演，并引入 Tikhonov 正则化求解{' '}
            <Formula tex="\hat{\boldsymbol{w}} = \left(\tfrac{1}{M}\boldsymbol{A}^{\mathrm{H}}\boldsymbol{A} + \lambda_{\mathrm{reg}}\boldsymbol{I}\right)^{-1}\tfrac{1}{M}\boldsymbol{A}^{\mathrm{H}}\boldsymbol{y}" />，
            解空间就被严格锁定在物理可实现的有限口径辐射流形之内。拖动下方四个控制量，亲眼验证“物理引导”与“无约束黑箱”在盲区外推和功率守恒上的根本分野。
          </p>

          <PhysicsGuidedInversionSandbox onResultChange={setInvLive} />
        </section>

        {/* ================= §8.5 VNA Calibration, Gain Measurement & Uncertainty ================= */}
        <section className="sec" id="s8-5">
          <div className="sec-h">
            <span className="sec-num num" data-l="measure">8.5</span>
            <div>
              <h2>矢量网络分析仪与 S₁₁、增益比较法实测解读</h2>
              <div className="sec-meta">
                <span>主线：测量</span>
                <span>约 7 分钟</span>
                <span className="echo-pill">↩ 3.4 史密斯圆图</span>
                <span className="echo-pill">↩ 3.6 弗里斯公式</span>
                <span className="echo-pill">↩ 6.3 标准增益喇叭</span>
              </div>
            </div>
          </div>

          <p>
            把天线拧到矢量网络分析仪（VNA）上之前，有一件新手最常忘、却能让整个下午的测试全部报废的动作——<strong>校准</strong>。
            VNA 内部定向耦合器会漏信号（方向性 <Formula tex="\T{e00}{e_{00}}" />），源端会二次反射（源匹配 <Formula tex="\T{e11}{e_{11}}" />），
            测试电缆还会带来衰减与整圈的相位旋转（跟踪项 <Formula tex="e_{10}e_{01}" />）。
            把<strong>短路（Short）、开路（Open）、负载（Load）</strong>三件已知标准件依次拧到电缆末端参考面上，
            正好列出 3 个方程解出 3 个复误差项，把仪器的脾气彻底剥离出去。
          </p>

          <p>
            同样，测天线增益也从来不是“读一个数”那么简单：有标准增益喇叭时用<strong>增益比较法</strong>，
            没有标准喇叭时拿三副未知天线两两配对套三次弗里斯公式（<strong>三天线法</strong>）。
            而全书天线篇的最后一句工程铁律是：<strong>任何不带不确定度区间的实测数字都是不完整的</strong>。
            只有用均方根（RSS）把标准喇叭定标、失配、静区反射与测距误差合成 <Formula tex="\pm u_c\ \mathrm{dB}" />，
            你才有资格判断仿真和实测到底“对上了没有”。
          </p>

          <DerivationTheater
            spec={CH08_DERIVATIONS.D7}
            onSyncSandbox={handleSyncSandbox}
            onCheckpointPass={handleDerivCheckpoint}
          />

          <S7VnaCalBench />

          <MisconceptionCard item={CH08_MISCONCEPTIONS[8]} onTryPreset={handleSyncSandbox} />

          <MicroCheckGroup
            section="8.5"
            checks={checksBySec('8.5')}
            completedIds={completedMap}
            onComplete={handleCheckComplete}
          />
        </section>

        {/* ================= 8.W Open Engineering Workshop ================= */}
        <section className="sec" id="s8-w">
          <div className="sec-h">
            <span className="sec-num num" data-l="measure">8.W</span>
            <div>
              <h2>综合设计实验：把一副天线从图纸带进暗室</h2>
              <div className="sec-meta">
                <span>综合设计</span>
                <span>15–30 分钟</span>
                <span>3 个工程案例 · 物理约束校验 · Markdown 测试计划书</span>
              </div>
            </div>
          </div>

          <p>
            选一个真实的工程案例（手机 2×2 MIMO、28 GHz 封装 AiP、或 1.2 米 Ku 抛物面），填满六张工程决策节点卡，
            生成可导出的《天线验证计划书》。若将 1.2 m 口径反射面天线强行置于 10 m 远场暗室中测量，或对辐射效率仅 35% 的手机天线采用无耗 S 参数法计算 ECC，
            系统将立即触发物理约束校验并给出定量误差分析。
          </p>

          <Ch08Workshop onChallengeScore={handleChallengeScore} />

          <LabExportToolbar
            report={{
              labId: 'ch08',
              chapterNum: 8,
              sectionLabel: '§8.W',
              labTitle: 'MIMO 互耦、物理引导反演与暗室测量规划',
              scenarioName: `${(nfLive?.params.freqGhz ?? 28).toFixed(1)} GHz ${nfLive?.params.nElements ?? 64} 元阵列近场聚焦（${(nfLive?.params.focalRangeM ?? 2.0).toFixed(1)} m）与物理引导反演`,
              objective: '综合评估大口径高频阵列夫琅禾费远场距离、无耗 S 参数 ECC 陷阱，以及稀疏角度采样下的物理引导阵流形反演稳定性。',
              formulaTex: 'R_{\\mathrm{ff}} = \\frac{2D^2}{\\lambda},\\qquad \\hat{\\boldsymbol{w}} = \\left(\\tfrac{1}{M}\\boldsymbol{A}^{\\mathrm{H}}\\boldsymbol{A}+\\lambda_{\\mathrm{reg}}\\boldsymbol{I}\\right)^{-1}\\tfrac{1}{M}\\boldsymbol{A}^{\\mathrm{H}}\\boldsymbol{y}',
              parameters: [
                { name: '工作频率', symbolTex: 'f', value: (nfLive?.params.freqGhz ?? 28).toFixed(1), unit: 'GHz' },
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
                {
                  name: '夫琅禾费远场距离',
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
                      ? '必须采用近场球面波聚焦权值'
                      : '已接近远场平面波区',
                },
                {
                  name: '物理引导功率守恒校验',
                  symbolTex: '\\hat{P}_{\\mathrm{rad}}/P_{\\mathrm{true}}',
                  value: (invLive?.physicsMetrics.powerRatio ?? 1.0).toFixed(3),
                  unit: '—',
                  status: invLive?.physicsMetrics.powerViolation ? 'warn' : 'pass',
                  note: invLive
                    ? `外推 RMSE 较黑箱降低 ${invLive.extrapRmseReductionPct.toFixed(1)}%`
                    : '显著抑制黑箱盲区发散',
                },
              ],
              numericParams: {
                freqGhz: Number((nfLive?.params.freqGhz ?? 28).toFixed(2)),
                apertureM: Number((nfLive?.apertureM ?? 0.337).toFixed(4)),
                snrDb:
                  invLive && Number.isFinite(invLive.params.snrDb)
                    ? invLive.params.snrDb
                    : 20,
                lambdaReg: invLive ? Math.pow(10, invLive.params.log10LambdaReg) : 0.01,
              },
              conclusionNotes: [
                '当口径电尺寸增大进入 6G XL-MIMO 体制时，2D²/λ 远场门槛可达数十米，暗室测试应优先采用平面近场扫描或紧缩场。',
                '终端紧凑 MIMO 天线存在导体/介质损耗时，严禁直接套用无耗 S 参数公式计算 ECC，必须基于实测三维方向图积分核验。',
                '将麦克斯韦阵流形先验与 Tikhonov 正则化结合，可在窄角稀疏含噪观测下稳定外推全空域方向图并严格守恒辐射总功率。',
              ],
            }}
          />
        </section>

        {/* ================= 8.R Review & Antenna Volume Finale ================= */}
        <section className="sec" id="s8-r">
          <div className="sec-h">
            <span className="sec-num num" data-l="multi">8.R</span>
            <div>
              <h2>本章小结与上篇知识总图（第 1–8 章）</h2>
              <div className="sec-meta">
                <span>上篇总结</span>
                <span>跨章总图 + 10 张间隔重复卡 + 下篇预告</span>
              </div>
            </div>
          </div>

          <p>
            走到这里，全书的<strong>上篇·天线篇（第 1–8 章）</strong>画上了完整的句号。
            从第 1 章建立的 <Formula tex="1/r" /> 远区辐射场概念出发，我们走过了辐射参数、传输线匹配、线天线与互耦、阵列综合、
            口径天线的二维傅里叶对偶以及微带天线的带宽极限，最终在第 8 章汇聚于 MIMO 阵列系统、全波数值仿真与微波暗室测量验证。
          </p>

          <Ch08KnowledgeGraph onJumpSection={scrollToEl} onSelectChapter={onSelectChapter} />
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
