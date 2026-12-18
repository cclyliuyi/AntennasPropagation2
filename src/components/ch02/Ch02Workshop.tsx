import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  ClipboardCheck,
  Copy,
  Download,
  Trophy,
} from 'lucide-react';
import { CH02_WORKSHOP_CASES, type Ch02WorkshopCase } from '../../data/ch02Data.ts';
import {
  C0,
  cAbs,
  cArgDeg,
  electricWaveImpedance,
  magneticWaveImpedance,
  fieldZoneBoundaries,
  classifyFieldZone,
  edgePhaseErrorDeg,
  formatDistanceM,
  hertzComplexPower,
  farFieldErrorAt,
  solveFarFieldMinR,
} from '../../kernel/radiation/index.ts';
import { MathProse } from '../RichText.tsx';
import { gradeLoop, maxLoopRadius } from './loopComparison.ts';
import { WorkshopVisualShowcase } from '../WorkshopVisualShowcase.tsx';

export function Ch02Workshop() {
  const [activeCaseId, setActiveCaseId] = useState<'W1' | 'W2' | 'W3'>('W1');
  const activeCase: Ch02WorkshopCase =
    CH02_WORKSHOP_CASES.find((c) => c.id === activeCaseId) ?? CH02_WORKSHOP_CASES[0];

  // 6-Node Structured Decision Canvas state
  const [sourceType, setSourceType] = useState<'electric' | 'magnetic'>(activeCase.defaultParams.sourceType);
  const [daM, setDaM] = useState(activeCase.defaultParams.daM);
  const [freqMHz, setFreqMHz] = useState(activeCase.defaultParams.freqHz / 1e6);
  const [rM, setRM] = useState(activeCase.defaultParams.rM);
  const [pickedZone, setPickedZone] = useState<'reactive' | 'fresnel' | 'far'>('reactive');
  const [usedOnly2D2, setUsedOnly2D2] = useState(false);
  const [pickedModel, setPickedModel] = useState<'quasistatic' | 'full3' | 'farfield'>('quasistatic');
  const [pickedProbe, setPickedProbe] = useState<'E' | 'H' | '377-convert'>('H');
  const [scalingNote, setScalingNote] = useState('');
  const [checkedNodes, setCheckedNodes] = useState(false);
  const [copied, setCopied] = useState(false);

  // Challenges C1, C2, C3 state
  const [c1R, setC1R] = useState('1.85');
  const [c1Res, setC1Res] = useState<{ score: number; msg: string } | null>(null);

  const [c2L, setC2L] = useState('6.00');
  const [c2Res, setC2Res] = useState<{ score: number; msg: string } | null>(null);

  const [c3A, setC3A] = useState('0.05');
  const [c3N, setC3N] = useState('3');
  const [c3Res, setC3Res] = useState<{ score: number; msg: string } | null>(null);

  const loadCase = (c: Ch02WorkshopCase) => {
    setActiveCaseId(c.id);
    setSourceType(c.defaultParams.sourceType);
    setDaM(c.defaultParams.daM);
    setFreqMHz(c.defaultParams.freqHz / 1e6);
    setRM(c.defaultParams.rM);
    setPickedZone(c.defaultParams.expectedZone);
    setUsedOnly2D2(false);
    setPickedModel(c.defaultParams.expectedModel);
    setPickedProbe(c.defaultParams.expectedMeasure === 'H' ? 'H' : 'E');
    setScalingNote('');
    setCheckedNodes(false);
  };

  // Live kernel metrics for the current canvas inputs
  const freqHz = Math.max(1e3, freqMHz * 1e6);
  const lambdaM = C0 / freqHz;
  const rLambda = rM / lambdaM;
  const kr = 2 * Math.PI * rLambda;
  const zones = useMemo(() => fieldZoneBoundaries(daM, freqHz), [daM, freqHz]);
  const trueZone = classifyFieldZone(daM, freqHz, rM);
  const phaseErrDeg = edgePhaseErrorDeg(daM, freqHz, rM);
  const zw = sourceType === 'electric' ? electricWaveImpedance(kr) : magneticWaveImpedance(kr);
  const zwMag = zw.magOhm;
  const zwPhase = zw.phaseDeg;
  const regime =
    kr > 10
      ? 'far (≈377 Ω)'
      : sourceType === 'electric'
        ? 'high-Z 电场主导（容性）'
        : 'low-Z 磁场主导（感性）';

  // Automated physics interceptors (Spec §10.7.2)
  const interceptors = useMemo(() => {
    const warnings: Array<{ code: string; title: string; detail: string }> = [];
    // Trap 1: Electrically small M7 ("贴着就是远场")
    if (zones.isElectricallySmall && (pickedZone === 'far' || usedOnly2D2) && rM < zones.farStartM) {
      warnings.push({
        code: 'PHYSICS_VIOLATION · M7',
        title: '近场误判提醒：未满足远场条件',
        detail: `2D_a²/λ 确实只有 ${formatDistanceM(zones.r2M)}，但此处 kr 才 ${kr.toFixed(4)}（r = ${rLambda.toFixed(4)}λ），远小于远场三判据最大值 ${formatDistanceM(zones.farStartM)}——1/r³ 准静态项正在绝对统治！`,
      });
    }
    // Trap 2: 377 Ω universal trap (M8)
    if (pickedProbe === '377-convert' && kr < 5) {
      warnings.push({
        code: 'PHYSICS_VIOLATION · M8',
        title: '波阻抗误用提醒：近场不能直接套用 377 Ω',
        detail: `当前 kr = ${kr.toFixed(4)} 位于近场，波阻抗为 ${zwMag.toFixed(2)} Ω ∠ ${zwPhase.toFixed(1)}°（${regime}），与 376.73 Ω 相差悬殊，绝不可用 E = 377H 换算！`,
      });
    }
    // Trap 3: Source type mismatch on W1/W2
    if ((activeCaseId === 'W1' || activeCaseId === 'W2') && sourceType === 'electric') {
      warnings.push({
        code: 'NEEDS_REVISION · 源型自洽',
        title: '源类型与物理描述冲突',
        detail: `本案例（${activeCase.title}）是大电流闭合线圈/变压器漏磁，属磁型低阻源（|Z_w| ≪ 377 Ω），而非高电压电型源。`,
      });
    }
    // Trap 4: Zone mismatch
    if (pickedZone !== trueZone) {
      const zName = { reactive: '感应近场', fresnel: '辐射近场（菲涅耳区）', far: '远场（夫琅禾费区）' };
      warnings.push({
        code: 'NEEDS_REVISION · 判区偏差',
        title: `场区判定与理论计算不符（理论判定：${zName[trueZone]}）`,
        detail: `当前距离 ${formatDistanceM(rM)}，感应近场边界 ${formatDistanceM(zones.reactiveEndM)}，远场起点 ${formatDistanceM(zones.farStartM)}。`,
      });
    }
    return warnings;
  }, [zones, pickedZone, usedOnly2D2, rM, kr, rLambda, pickedProbe, zwMag, zwPhase, regime, activeCaseId, activeCase.title, sourceType, trueZone]);

  const markdownReport = useMemo(() => {
    const zName = { reactive: '感应近场', fresnel: '辐射近场（菲涅耳区）', far: '远场（夫琅禾费区）' };
    const mName = { quasistatic: '准静态近似 (1/r³ 或 1/r²)', full3: '全三项精确模型', farfield: '远场通用配方 (1/r)' };
    return [
      `# 《场区判定单》 · ${activeCase.id} ${activeCase.title}`,
      '',
      `## 1. 源识别与电距离`,
      `- 源类型：${sourceType === 'electric' ? '电型源（高电压短导体）' : '磁型源（大电流回路/线圈）'}`,
      `- 口径 D_a = ${formatDistanceM(daM)}，频率 f = ${freqMHz} MHz（λ = ${formatDistanceM(lambdaM)}，D_a/λ = ${zones.daOverLambda.toExponential(2)}）`,
      `- 关注距离 r = ${formatDistanceM(rM)}（r/λ = ${rLambda.toFixed(4)}，kr = ${kr.toFixed(4)} rad）`,
      '',
      `## 2. 场区边界与判区（S5 计算结果）`,
      `- 2D_a²/λ = ${formatDistanceM(zones.r2M)} | 1.6λ = ${formatDistanceM(zones.rLambdaM)} | 5D_a = ${formatDistanceM(zones.rDM)}`,
      `- 是否电小（D_a < 0.1λ）：${zones.isElectricallySmall ? '是（改用三判据最大值）' : '否'}`,
      `- 远场起点 = ${formatDistanceM(zones.farStartM)}；边缘二次相位误差 ≈ ${phaseErrDeg.toFixed(1)}°`,
      `- 判定场区：**${zName[trueZone]}**；选用模型：${mName[pickedModel]}`,
      '',
      `## 3. 波阻抗与测量对策（S4 计算结果）`,
      `- 波阻抗 Z_w = ${zwMag.toFixed(2)} Ω ∠ ${zwPhase.toFixed(1)}°（${regime}）`,
      `- 工程参考结论：${activeCase.referenceConclusion}`,
      '',
      `## 4. 10× 尺度迁移预测`,
      `- ${scalingNote.trim() || activeCase.scalingHint}`,
    ].join('\n');
  }, [activeCase, sourceType, daM, freqMHz, lambdaM, zones, rM, rLambda, kr, phaseErrDeg, trueZone, pickedModel, zwMag, zwPhase, regime, scalingNote]);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(markdownReport);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      setCopied(false);
    }
  };

  const handleDownload = () => {
    const blob = new Blob([markdownReport], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `ch02-field-zone-report-${activeCase.id}.md`;
    a.click();
    URL.revokeObjectURL(url);
  };

  // Challenge graders (Spec §11.3)
  const gradeC1 = () => {
    const r = parseFloat(c1R);
    if (!Number.isFinite(r) || r <= 0 || Math.abs(r * 100 - Math.round(r * 100)) > 1e-8) {
      setC1Res({ score: 0, msg: '测距应大于零，按 0.01λ 一档选取。' });
      return;
    }
    const qp = Math.abs(hertzComplexPower(r).qOverP) * 100; // %
    const err = farFieldErrorAt(r, Math.PI / 2);
    const limits = solveFarFieldMinR(1, 5);
    const ok = qp <= 1.0 && err.ampErrPct <= 1.0 && err.phaseErrDeg <= 5.0;
    if (!ok) {
      setC1Res({
        score: 0,
        msg: `未达标：r=${r.toFixed(3)}λ 处 |Q|/P=${qp.toFixed(2)}% (需≤1%)、幅度误差=${err.ampErrPct.toFixed(2)}% (需≤1%)、相位误差=${err.phaseErrDeg.toFixed(2)}° (需≤5°)。三者中最严的是相位 5°（${limits.rMinPhaseLambda.toFixed(4)}λ）。`,
      });
      return;
    }
    const firstStep = Math.ceil(limits.rMinAllLambda * 100) / 100;
    const score = r <= firstStep ? 100 : r <= 2.2 ? 80 : 65;
    setC1Res({
      score,
      msg: `已达标（${score} 分）！r=${r.toFixed(3)}λ 处 |Q|/P=${qp.toFixed(3)}%、幅度误差=${err.ampErrPct.toFixed(3)}%、相位误差=${err.phaseErrDeg.toFixed(3)}°（三条门限分别对应 ${limits.rMinQLambda.toFixed(4)}λ / ${limits.rMinAmpLambda.toFixed(4)}λ / ${limits.rMinPhaseLambda.toFixed(4)}λ）。按 0.01λ 选距，最低一档是 ${firstStep.toFixed(2)}λ。`,
    });
  };

  const gradeC2 = () => {
    const L = parseFloat(c2L);
    if (!Number.isFinite(L) || L <= 0 || Math.abs(L * 10 - Math.round(L * 10)) > 1e-8) {
      setC2Res({ score: 0, msg: '测距应大于零，按 0.1 m 一档选取。' });
      return;
    }
    const a1 = fieldZoneBoundaries(0.3, 10e9).farStartM; // ≈ 6.0042 m
    const a2 = fieldZoneBoundaries(0.08, 2.45e9).farStartM; // 0.40 m
    const a3 = fieldZoneBoundaries(0.02, 300e6).farStartM; // 1.60 m (1.6*1m!)
    const minL = Math.max(a1, a2, a3);
    if (L < minL) {
      setC2Res({
        score: 0,
        msg: `三副天线的远场起点约为 ${a1.toFixed(4)} m、${a2.toFixed(4)} m、${a3.toFixed(4)} m。用最长的一项判断。若按 0.1 m 选距，需向上取到 ${(Math.ceil(minL * 10) / 10).toFixed(1)} m。`,
      });
      return;
    }
    const excessRatio = Math.max(0, (L - minL) / minL);
    const firstStep = Math.ceil(minL * 10) / 10;
    const score = L <= firstStep ? 100 : Math.max(40, 90 - Math.floor(excessRatio / 0.1) * 10);
    setC2Res({
      score,
      msg: `已达标（${score} 分）！三副天线分别需 ${a1.toFixed(4)} m / ${a2.toFixed(4)} m / ${a3.toFixed(4)} m，你的 ${L.toFixed(4)} m 全部覆盖。按 0.1 m 选距，最低一档是 ${firstStep.toFixed(1)} m。`,
    });
  };

  const gradeC3 = () => setC3Res(gradeLoop(Number(c3A), Number(c3N)));

  return (
    <MathProse>
    <div style={{ display: 'grid', gap: 20 }}>
      {/* Case picker */}
      <div className="card">
        <div className="card-h">
          <span className="tag">2.W 综合设计实验</span>
          <span>近场与远场测量判别——6 节点结构化工程设计流程与物理约束校验</span>
        </div>
        <div className="card-b" style={{ display: 'grid', gap: 12 }}>
          <div className="row" style={{ gap: 8 }}>
            {CH02_WORKSHOP_CASES.map((c) => (
              <button
                key={c.id}
                type="button"
                className={`ibtn sm${activeCaseId === c.id ? ' pri' : ''}`}
                onClick={() => loadCase(c)}
              >
                {c.id} · {c.title}
              </button>
            ))}
          </div>
          <div style={{ padding: '10px 12px', borderRadius: 6, background: 'var(--c-sunk)', fontSize: 13.5, lineHeight: '22px' }}>
            <span className="tag-badge" style={{ marginRight: 8 }}>{activeCase.tag}</span>
            <strong>任务书：</strong>{activeCase.brief}
          </div>

          <WorkshopVisualShowcase
            chapter={2}
            caseId={activeCaseId}
            liveMetrics={[
              { label: '频率', value: `${freqMHz} MHz` },
              { label: '口径 D_a', value: formatDistanceM(daM) },
              { label: '关注距离 r', value: formatDistanceM(rM) },
              { label: '远场起点', value: formatDistanceM(zones.farStartM) },
            ]}
          />

          <div className="ch02-workshop-grid">
            {/* Left: 6-Node Structured Decision Canvas */}
            <div style={{ display: 'grid', gap: 10 }}>
              {/* Node 1 */}
              <div style={{ padding: '10px 12px', borderRadius: 6, border: '1px solid var(--c-rule)', background: 'var(--c-panel)', display: 'grid', gap: 8 }}>
                <div style={{ fontSize: 12.5, fontWeight: 700 }}>Node 1 · 识别辐射/干扰源与最大口径 D_a</div>
                <div className="row" style={{ gap: 10 }}>
                  <div className="seg">
                    <button type="button" aria-pressed={sourceType === 'electric'} onClick={() => setSourceType('electric')}>电型源（高电压短导体）</button>
                    <button type="button" aria-pressed={sourceType === 'magnetic'} onClick={() => setSourceType('magnetic')}>磁型源（大电流回路）</button>
                  </div>
                  <label style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: 12 }}>
                    D_a (m):
                    <input
                      type="number"
                      step={0.01}
                      min={0.001}
                      value={daM}
                      onChange={(e) => setDaM(Math.max(0.001, parseFloat(e.target.value) || 0.01))}
                      style={{ width: 80, height: 28, border: '1px solid var(--c-rule2)', borderRadius: 5, padding: '0 6px', fontFamily: 'var(--f-mono)', background: 'var(--c-paper)' }}
                    />
                  </label>
                </div>
              </div>

              {/* Node 2 */}
              <div style={{ padding: '10px 12px', borderRadius: 6, border: '1px solid var(--c-rule)', background: 'var(--c-panel)', display: 'grid', gap: 8 }}>
                <div style={{ fontSize: 12.5, fontWeight: 700 }}>Node 2 · 工作频率与关注距离 → 电距离 kr</div>
                <div className="row" style={{ gap: 12 }}>
                  <label style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: 12 }}>
                    f (MHz):
                    <input
                      type="number"
                      step={1}
                      min={0.01}
                      value={freqMHz}
                      onChange={(e) => setFreqMHz(Math.max(0.01, parseFloat(e.target.value) || 1))}
                      style={{ width: 92, height: 28, border: '1px solid var(--c-rule2)', borderRadius: 5, padding: '0 6px', fontFamily: 'var(--f-mono)', background: 'var(--c-paper)' }}
                    />
                  </label>
                  <label style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: 12 }}>
                    r (m):
                    <input
                      type="number"
                      step={0.01}
                      min={0.001}
                      value={rM}
                      onChange={(e) => setRM(Math.max(0.001, parseFloat(e.target.value) || 0.01))}
                      style={{ width: 82, height: 28, border: '1px solid var(--c-rule2)', borderRadius: 5, padding: '0 6px', fontFamily: 'var(--f-mono)', background: 'var(--c-paper)' }}
                    />
                  </label>
                  <span className="num" style={{ fontSize: 12, color: 'var(--c-phase)' }}>
                    λ = {formatDistanceM(lambdaM)} · kr = {kr.toFixed(4)}
                  </span>
                </div>
              </div>

              {/* Node 3 */}
              <div style={{ padding: '10px 12px', borderRadius: 6, border: '1px solid var(--c-rule)', background: 'var(--c-panel)', display: 'grid', gap: 8 }}>
                <div style={{ fontSize: 12.5, fontWeight: 700 }}>Node 3 · 判定所处场区</div>
                <div className="row" style={{ gap: 10 }}>
                  <div className="seg">
                    <button type="button" aria-pressed={pickedZone === 'reactive'} onClick={() => setPickedZone('reactive')}>感应近场</button>
                    <button type="button" aria-pressed={pickedZone === 'fresnel'} onClick={() => setPickedZone('fresnel')}>菲涅耳区</button>
                    <button type="button" aria-pressed={pickedZone === 'far'} onClick={() => setPickedZone('far')}>远场</button>
                  </div>
                  <label className="chk" style={{ fontSize: 12 }}>
                    <input type="checkbox" checked={usedOnly2D2} onChange={(e) => setUsedOnly2D2(e.target.checked)} />
                    仅按 2D_a²/λ 判断（验证 M7 约束提示）
                  </label>
                </div>
              </div>

              {/* Node 4 */}
              <div style={{ padding: '10px 12px', borderRadius: 6, border: '1px solid var(--c-rule)', background: 'var(--c-panel)', display: 'grid', gap: 8 }}>
                <div style={{ fontSize: 12.5, fontWeight: 700 }}>Node 4 · 选用场模型与衰减规律</div>
                <div className="seg">
                  <button type="button" aria-pressed={pickedModel === 'quasistatic'} onClick={() => setPickedModel('quasistatic')}>准静态 (1/r³ 或 1/r²)</button>
                  <button type="button" aria-pressed={pickedModel === 'full3'} onClick={() => setPickedModel('full3')}>全三项精确模型</button>
                  <button type="button" aria-pressed={pickedModel === 'farfield'} onClick={() => setPickedModel('farfield')}>远场配方 (1/r)</button>
                </div>
              </div>

              {/* Node 5 */}
              <div style={{ padding: '10px 12px', borderRadius: 6, border: '1px solid var(--c-rule)', background: 'var(--c-panel)', display: 'grid', gap: 8 }}>
                <div style={{ fontSize: 12.5, fontWeight: 700 }}>Node 5 · 选测量探头与屏蔽/测试对策</div>
                <div className="seg">
                  <button type="button" aria-pressed={pickedProbe === 'H'} onClick={() => setPickedProbe('H')}>磁场环探头测 H + 高 μ 磁分流</button>
                  <button type="button" aria-pressed={pickedProbe === 'E'} onClick={() => setPickedProbe('E')}>电场探头测 E / 紧缩场或近场扫描</button>
                  <button type="button" aria-pressed={pickedProbe === '377-convert'} onClick={() => setPickedProbe('377-convert')}>测 H 再乘 377 Ω 算 E (测试 M8)</button>
                </div>
              </div>

              {/* Node 6 */}
              <div style={{ padding: '10px 12px', borderRadius: 6, border: '1px solid var(--c-rule)', background: 'var(--c-panel)', display: 'grid', gap: 8 }}>
                <div style={{ fontSize: 12.5, fontWeight: 700 }}>Node 6 · 10× 距离/频率迁移预测与校核</div>
                <input
                  type="text"
                  value={scalingNote}
                  onChange={(e) => setScalingNote(e.target.value)}
                  placeholder="例：若距离拉远 10 倍，近场 1/r³ 场强降 60 dB…"
                  style={{ height: 32, border: '1px solid var(--c-rule2)', borderRadius: 5, padding: '0 8px', background: 'var(--c-paper)', fontSize: 12.5 }}
                />
                <div className="row" style={{ gap: 8 }}>
                  <button type="button" className="ibtn sm pri" onClick={() => setCheckedNodes(true)}>
                    <ClipboardCheck size={13} /> 执行物理约束校验
                  </button>
                  <button type="button" className="ibtn sm" onClick={handleCopy}>
                    <Copy size={13} /> {copied ? '已复制判定单' : '复制 Markdown 判定单'}
                  </button>
                  <button type="button" className="ibtn sm ghost" onClick={handleDownload}>
                    <Download size={13} /> 导出 .md
                  </button>
                </div>
              </div>
            </div>

            {/* Right: Live S4/S5 Kernel Verification & Automated Physics Interceptors */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              <div style={{ padding: '12px 14px', borderRadius: 8, border: '1px solid var(--c-rule2)', background: 'var(--c-sunk)', display: 'grid', gap: 8 }}>
                <div style={{ fontSize: 12.5, fontWeight: 700, color: 'var(--c-ink)' }}>
                  S4 + S5 实时计算核验读数
                </div>
                <div className="num" style={{ fontSize: 12, display: 'grid', gap: 4 }}>
                  <div>D_a / λ = {zones.daOverLambda.toExponential(2)}（{zones.isElectricallySmall ? '电小天线' : '电大/常规天线'}）</div>
                  <div>R₁ = {formatDistanceM(zones.r1M)} · R₂ (2D²/λ) = {formatDistanceM(zones.r2M)}</div>
                  <div>1.6λ = {formatDistanceM(zones.rLambdaM)} · 5D_a = {formatDistanceM(zones.rDM)}</div>
                  <div style={{ color: 'var(--c-beam)', fontWeight: 600 }}>
                    远场起点 farStart = {formatDistanceM(zones.farStartM)}
                  </div>
                  <div>r 处边缘相位误差 = {phaseErrDeg.toFixed(1)}°</div>
                  <div style={{ color: sourceType === 'electric' ? 'var(--c-efield)' : 'var(--c-hfield)', fontWeight: 600 }}>
                    波阻抗 |Z_w| = {zwMag < 0.1 ? zwMag.toFixed(3) : zwMag.toFixed(2)} Ω ∠ {zwPhase.toFixed(1)}°（{regime}）
                  </div>
                </div>
              </div>

              {/* Interceptors output */}
              {interceptors.length > 0 ? (
                interceptors.map((w) => (
                  <div
                    key={w.code}
                    style={{
                      padding: '10px 12px',
                      borderRadius: 6,
                      border: '1.5px solid var(--c-warn)',
                      background: 'color-mix(in srgb, var(--c-warn) 10%, var(--c-panel))',
                      fontSize: 12.5,
                      lineHeight: '20px',
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontWeight: 700, color: 'var(--c-warn)', marginBottom: 4 }}>
                      <AlertTriangle size={14} /> {w.code} · {w.title}
                    </div>
                    <div>{w.detail}</div>
                  </div>
                ))
              ) : (
                <div
                  style={{
                    padding: '10px 12px',
                    borderRadius: 6,
                    border: '1.5px solid var(--c-ok)',
                    background: 'color-mix(in srgb, var(--c-ok) 9%, var(--c-panel))',
                    fontSize: 12.5,
                    lineHeight: '20px',
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontWeight: 700, color: 'var(--c-ok)', marginBottom: 4 }}>
                    <CheckCircle2 size={14} /> 物理极限全检通过 · 0 违规
                  </div>
                  <div>{activeCase.referenceConclusion}</div>
                  {checkedNodes && (
                    <div style={{ marginTop: 6, color: 'var(--c-ink2)' }}>
                      <strong>10× 迁移参考：</strong>{activeCase.scalingHint}
                    </div>
                  )}
                </div>
              )}

              {/* Live Markdown preview */}
              <details style={{ border: '1px solid var(--c-rule)', borderRadius: 6, padding: '8px 10px', background: 'var(--c-panel)' }}>
                <summary style={{ cursor: 'pointer', fontSize: 12, fontWeight: 600 }}>预览自动汇总《场区判定单》</summary>
                <pre style={{ margin: '8px 0 0', fontSize: 11, whiteSpace: 'pre-wrap', fontFamily: 'var(--f-mono)', color: 'var(--c-ink2)' }}>
                  {markdownReport}
                </pre>
              </details>
            </div>
          </div>
        </div>
      </div>

      {/* Parameterized Engineering Challenges C1-C3 (Spec §11.3) */}
      <div className="card" id="ch02-challenges">
        <div className="card-h">
          <Trophy size={14} style={{ color: 'var(--c-current)' }} />
          <span>参数化工程设计练习（C1 – C3 · 实时自动判分）</span>
        </div>
        <div className="card-b" style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: 12 }}>
          {/* C1 */}
          <div style={{ padding: 12, borderRadius: 6, border: '1px solid var(--c-rule)', background: 'var(--c-sunk)', display: 'grid', gap: 8 }}>
            <div style={{ fontWeight: 700, fontSize: 13 }}>C1 · 干净的远场（LO7 / LO8）</div>
            <p style={{ margin: 0, fontSize: 12.5, color: 'var(--c-ink2)', lineHeight: '20px' }}>
              对赫兹偶极子，按 0.01λ 一档选取<strong>最小</strong>距离，使之同时满足：|Q|/P ≤ 1%、幅度误差 ≤ 1%、相位误差 ≤ 5°。
            </p>
            <div className="row" style={{ gap: 6 }}>
              <input
                type="number"
                step={0.01}
                value={c1R}
                onChange={(e) => { setC1R(e.target.value); setC1Res(null); }}
                style={{ width: 90, height: 30, border: '1px solid var(--c-rule2)', borderRadius: 5, padding: '0 8px', fontFamily: 'var(--f-mono)', background: 'var(--c-panel)' }}
              />
              <span className="num" style={{ fontSize: 12 }}>λ</span>
              <button type="button" className="ibtn sm pri" onClick={gradeC1}>提交 C1</button>
            </div>
            {c1Res && (
              <p className={`fb ${c1Res.score > 0 ? 'ok' : 'no'}`} style={{ margin: 0, fontSize: 12 }}>{c1Res.msg}</p>
            )}
          </div>

          {/* C2 */}
          <div style={{ padding: 12, borderRadius: 6, border: '1px solid var(--c-rule)', background: 'var(--c-sunk)', display: 'grid', gap: 8 }}>
            <div style={{ fontWeight: 700, fontSize: 13 }}>C2 · 给三副天线选一间暗室（LO5）</div>
            <p style={{ margin: 0, fontSize: 12.5, color: 'var(--c-ink2)', lineHeight: '20px' }}>
              ① 30 cm、10 GHz，② 8 cm、2.45 GHz，③ 2 cm、300 MHz。按三判据选最短暗室测试距离，每档 0.1 m。此处按精确光速换算，① 的波长略小于 S5 的 3 cm。
            </p>
            <div className="row" style={{ gap: 6 }}>
              <input
                type="number"
                step={0.1}
                value={c2L}
                onChange={(e) => { setC2L(e.target.value); setC2Res(null); }}
                style={{ width: 90, height: 30, border: '1px solid var(--c-rule2)', borderRadius: 5, padding: '0 8px', fontFamily: 'var(--f-mono)', background: 'var(--c-panel)' }}
              />
              <span className="num" style={{ fontSize: 12 }}>m</span>
              <button type="button" className="ibtn sm pri" onClick={gradeC2}>提交 C2</button>
            </div>
            {c2Res && (
              <p className={`fb ${c2Res.score > 0 ? 'ok' : 'no'}`} style={{ margin: 0, fontSize: 12 }}>{c2Res.msg}</p>
            )}
          </div>

          {/* C3 */}
          <div style={{ padding: 12, borderRadius: 6, border: '1px solid var(--c-rule)', background: 'var(--c-sunk)', display: 'grid', gap: 8 }}>
            <div style={{ fontWeight: 700, fontSize: 13 }}>C3 · 小环追振子（LO6）</div>
            <p style={{ margin: 0, fontSize: 12.5, color: 'var(--c-ink2)', lineHeight: '20px' }}>
              外壳要求直径不超过 0.1λ。A6 还要求<strong>每匝周长</strong>不超过 0.1λ。假设各匝等流同相，求辐射电阻达到 0.1λ 均匀电流元水平（约 7.89 Ω）的最少匝数。先提交初值，看三匝方案能否成立。
            </p>
            <div className="row" style={{ gap: 6, flexWrap: 'wrap' }}>
              <button type="button" className="ibtn sm" onClick={() => { setC3A('0.05'); setC3N('3'); setC3Res(null); }}>直径 0.1λ 三匝</button>
              <button type="button" className="ibtn sm" onClick={() => { setC3A(String(maxLoopRadius)); setC3Res(null); }}>每匝周长取 0.1λ</button>
              {c3A === String(maxLoopRadius) && <span>半径取 0.1λ/(2π)，计算保留全精度</span>}
            </div>
            <div className="row" style={{ gap: 6, flexWrap: 'wrap' }}>
              <label htmlFor="c3-a" style={{ fontSize: 11.5 }}>a/λ</label>
              <input
                id="c3-a" type="number"
                step="any" min={0}
                value={c3A}
                onChange={(e) => { setC3A(e.target.value); setC3Res(null); }}
                style={{ width: 108, height: 30, border: '1px solid var(--c-rule2)', borderRadius: 5, padding: '0 6px', fontFamily: 'var(--f-mono)', background: 'var(--c-panel)' }}
              />
              <label htmlFor="c3-n" style={{ fontSize: 11.5 }}>匝数 N</label>
              <input
                id="c3-n" type="number"
                step={1}
                min={1}
                value={c3N}
                onChange={(e) => { setC3N(e.target.value); setC3Res(null); }}
                style={{ width: 52, height: 30, border: '1px solid var(--c-rule2)', borderRadius: 5, padding: '0 6px', fontFamily: 'var(--f-mono)', background: 'var(--c-panel)' }}
              />
              <button type="button" className="ibtn sm pri" onClick={gradeC3}>提交 C3</button>
            </div>
            {c3Res && (
              <p className={`fb ${c3Res.score > 0 ? 'ok' : 'no'}`} style={{ margin: 0, fontSize: 12 }}>{c3Res.msg}</p>
            )}
          </div>
        </div>
      </div>
    </div>
      </MathProse>
  );
}
