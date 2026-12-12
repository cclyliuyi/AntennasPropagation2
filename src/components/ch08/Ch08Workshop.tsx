import { useMemo, useState } from 'react';
import { AlertTriangle, Check, CheckCircle2, Copy, Download, ShieldAlert } from 'lucide-react';
import { CH08_WORKSHOP_CASES, Ch08WorkshopCase } from '../../data/ch08Data.ts';
import {
  edgePhaseErrorDeg,
  estimateCemScale,
  farFieldDistanceM,
  fdtdDispersionFormula,
  planNearFieldScan,
  requiredReflectivityForSllDb,
  rssUncertaintyBudget,
} from '../../kernel/mimo/index.ts';
import { MathProse } from '../RichText.tsx';
import { WorkshopVisualShowcase } from '../WorkshopVisualShowcase.tsx';

interface Ch08WorkshopProps {
  onChallengeScore?: (id: string, score: number) => void;
}

interface ChallengeItem {
  id: 'C1' | 'C2' | 'C3' | 'C4';
  title: string;
  prompt: string;
  unit: string;
  target: number;
  tolerance: number;
  hint: string;
  solution: string;
}

const CHALLENGES: ChallengeItem[] = [
  {
    id: 'C1',
    title: 'C1 · 手机 MIMO 间距下限',
    prompt: '3.5 GHz（λ = 85.7 mm）两根无耗共轭匹配半波振子，同时要求 ECC ≤ 0.1 且总效率 η_tot ≥ 80%，最小中心间距是多少毫米？',
    unit: 'mm',
    target: 17.1,
    tolerance: 0.9,
    hint: '在 S2 中先找瓶颈：ECC=0.1 在 0.144λ，但 η_tot=80% 在 0.199λ。乘以 85.66 mm 即可。',
    solution: '0.199 × 85.66 mm ≈ 17.1 mm（瓶颈在总效率而非 ECC）。',
  },
  {
    id: 'C2',
    title: 'C2 · 1.2 m 反射面最小远场暗室长度',
    prompt: '12 GHz 下测口径 D = 1.2 m 的抛物面反射面，按 2D²/λ 准则所需最小远场距离是多少米？',
    unit: 'm',
    target: 115.3,
    tolerance: 1.2,
    hint: 'λ = c / f = 0.02498 m，代入 R = 2 D² / λ。',
    solution: '2 × 1.2² / 0.02498 = 115.28 m —— 远超常规室内远场暗室，必须改用近场或紧缩场！',
  },
  {
    id: 'C3',
    title: 'C3 · 低副瓣暗室静区反射要求',
    prompt: '要以 ≤ 1 dB 误差测准 −30 dB 副瓣，暗室静区反射电平必须低于多少 dB？（输入负数，如 -48.3）',
    unit: 'dB',
    target: -48.3,
    tolerance: 0.6,
    hint: '20 log₁₀(10^(1/20) − 1) − 30 ≈ −18.3 − 30。',
    solution: '−48.3 dB（1 dB 波纹对应比被测副瓣低 18.3 dB 的杂散干扰）。',
  },
  {
    id: 'C4',
    title: 'C4 · 三天线法反解增益 G_A',
    prompt: '10 GHz、R = 5 m（FSPL = 66.43 dB），测得 S₂₁(AB) = −32 dB，S₂₁(AC) = −35 dB，S₂₁(BC) = −38 dB，求天线 A 增益（dBi）。',
    unit: 'dBi',
    target: 18.72,
    tolerance: 0.25,
    hint: 'G_A = ½ [S₂₁(AB) + S₂₁(AC) − S₂₁(BC) + FSPL]。',
    solution: '0.5 × (−32 − 35 − (−38) + 66.43) = 18.72 dBi（别忘附带 ±0.26 dB 不确定度）。',
  },
];

export function Ch08Workshop({ onChallengeScore }: Ch08WorkshopProps) {
  const [caseId, setCaseId] = useState<'W1' | 'W2' | 'W3'>('W3');
  const activeCase: Ch08WorkshopCase =
    CH08_WORKSHOP_CASES.find((c) => c.id === caseId) ?? CH08_WORKSHOP_CASES[2];

  // Editable 6-node plan state synced when switching W1/W2/W3
  const [cemMethod, setCemMethod] = useState<'MoM' | 'FEM' | 'FDTD'>(activeCase.defaultCem);
  const [nLambda, setNLambda] = useState(activeCase.defaultNLambda);
  const [testRange, setTestRange] = useState<'far_field' | 'catr' | 'planar_nf' | 'spherical_nf'>(
    activeCase.defaultTestRange,
  );
  const [rangeM, setRangeM] = useState(activeCase.defaultRangeM);
  const [eccMethod, setEccMethod] = useState<'pattern' | 's_param' | 'na'>(activeCase.defaultEccMethod);
  const [efficiency, setEfficiency] = useState(activeCase.defaultEfficiency);
  const [gainMethod, setGainMethod] = useState<'comparison' | 'three_antenna' | 'ota_substitution'>(
    activeCase.defaultGainMethod,
  );
  const [targetSllDb, setTargetSllDb] = useState(30);
  const [copied, setCopied] = useState(false);

  // Challenges C1-C4 state
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [graded, setGraded] = useState<Record<string, 'pass' | 'fail'>>({});

  const selectCase = (c: Ch08WorkshopCase) => {
    setCaseId(c.id);
    setCemMethod(c.defaultCem);
    setNLambda(c.defaultNLambda);
    setTestRange(c.defaultTestRange);
    setRangeM(c.defaultRangeM);
    setEccMethod(c.defaultEccMethod);
    setEfficiency(c.defaultEfficiency);
    setGainMethod(c.defaultGainMethod);
    setTargetSllDb(c.id === 'W3' ? 30 : 20);
  };

  // Real deterministic physics audit (Interceptors!)
  const audit = useMemo(() => {
    const ffDist = farFieldDistanceM(activeCase.daM, activeCase.freqGhz);
    const edgeErr = edgePhaseErrorDeg(activeCase.daM, activeCase.freqGhz, rangeM);
    const cemScale = estimateCemScale(
      Math.min(20, activeCase.sizeLambda),
      nLambda,
      activeCase.freqGhz,
      activeCase.id === 'W3',
    );
    const disp = fdtdDispersionFormula(nLambda, 0.5, Math.max(5, Math.min(20, activeCase.sizeLambda)));
    const nfPlan = planNearFieldScan({
      daM: activeCase.daM,
      freqGhz: activeCase.freqGhz,
      probeDistM: activeCase.id === 'W3' ? 0.15 : 0.05,
      targetValidAngleDeg: 30,
      spacingLambda: 0.5,
    });
    const reqRefl = requiredReflectivityForSllDb(targetSllDb, 1.0);

    const budget = rssUncertaintyBudget([
      { id: 'ref', label: gainMethod === 'three_antenna' ? 'VNA S₂₁ 幅度精度' : '标准增益喇叭定标', sigmaDb: gainMethod === 'three_antenna' ? 0.15 : 0.25 },
      { id: 'range', label: testRange === 'far_field' ? '有限距离相位误差' : '扫描截断 / 静区锥削', sigmaDb: testRange === 'far_field' && rangeM < ffDist ? 0.85 : 0.1 },
      { id: 'refl', label: '暗室静区反射波纹', sigmaDb: 0.09 },
      { id: 'mismatch', label: '端口失配与连接重复性', sigmaDb: 0.13 },
      { id: 'align', label: '对准与极化交叉误差', sigmaDb: 0.08 },
    ]);

    const blockers: Array<{ code: string; title: string; detail: string }> = [];
    const warnings: Array<{ code: string; title: string; detail: string }> = [];

    // Interceptor 1: "暗室不够长" (physics_violation)
    if (testRange === 'far_field' && rangeM < ffDist * 0.98) {
      blockers.push({
        code: 'PHYSICS_VIOLATION_RANGE',
        title: `物理约束校验：暗室测试距离不足（需要 ${ffDist.toFixed(1)} m，当前仅 ${rangeM.toFixed(1)} m）`,
        detail: `边缘二次相位差高达 ${edgeErr.toFixed(1)}°（远超 22.5° 上限），方向图零点将被彻底填平、增益严重偏低！请切换为平面近场扫描或紧缩场 CATR。`,
      });
    }

    // Interceptor 2: "有耗天线用 S 参数算 ECC" (M3)
    if (eccMethod === 's_param' && efficiency < 0.6) {
      blockers.push({
        code: 'PHYSICS_VIOLATION_M3',
        title: `物理约束校验：有耗天线（效率 ${(efficiency * 100).toFixed(0)}%）严禁用 S 参数法算 ECC`,
        detail: 'S 参数 ECC 公式假设天线 100% 无耗（A2）。高欧姆与介质损耗会吸收耦合能量，造成 |S₂₁| 偏低的假象，导致 ECC 被严重低估。必须切换为三维方向图重叠积分（球面近场 / 多探头 OTA）。',
      });
    }

    // Interceptor 3: W2 chip-integrated AiP cannot directly attach VNA coax for three-antenna
    if (activeCase.id === 'W2' && gainMethod === 'three_antenna') {
      warnings.push({
        code: 'AIP_NO_PORT',
        title: '封装接口提醒：28 GHz AiP 端口封在芯片内部',
        detail: '无外露同轴馈口，无法像独立天线一样直接接 VNA 做三天线法，建议使用标准喇叭 + 功率计 OTA 替代法标定 EIRP。',
      });
    }

    // Interceptor 4: FDTD dispersion check
    if (cemMethod === 'FDTD' && Math.abs(disp.phaseErrDegOverDist) > 15) {
      warnings.push({
        code: 'FDTD_DISPERSION',
        title: `数值色散偏大：λ/${nLambda} 网格跨过 ${Math.min(20, activeCase.sizeLambda).toFixed(0)}λ 累积相位误差 ${Math.abs(disp.phaseErrDegOverDist).toFixed(1)}°`,
        detail: '建议将网格加密到 λ/20 以上，并做一次网格翻倍收敛验证。',
      });
    }

    // Interceptor 5: W3 electrically huge (48 lambda) with FEM/FDTD warning
    if (activeCase.id === 'W3' && cemMethod !== 'MoM') {
      warnings.push({
        code: 'CEM_SCALE_LARGE',
        title: `电大尺度提醒：48λ 全金属反射面用 ${cemMethod} 体积网格代价极高`,
        detail: '开放空间电大金属反射面优先选 MoM + MLFMA 或物理光学（PO），只离散表面而非空气体积。',
      });
    }

    return { ffDist, edgeErr, cemScale, disp, nfPlan, reqRefl, budget, blockers, warnings };
  }, [activeCase, cemMethod, nLambda, testRange, rangeM, eccMethod, efficiency, gainMethod, targetSllDb]);

  // Live Markdown Report Generator
  const markdownReport = useMemo(() => {
    const rangeNames = {
      far_field: `远场暗室 (R = ${rangeM.toFixed(1)} m)`,
      catr: '紧缩场 CATR（偏置抛物反射面准直）',
      planar_nf: `平面近场扫描（Δ = λ/2, L = ${audit.nfPlan.scanSizeM.toFixed(2)} m, ${audit.nfPlan.pointsPerAxis}×${audit.nfPlan.pointsPerAxis} 点）`,
      spherical_nf: '球面近场 / 多探头 OTA 暗室',
    };
    const gainNames = {
      comparison: '标准增益喇叭增益比较法',
      three_antenna: '三天线法（弗里斯三方程联立）',
      ota_substitution: 'OTA 辐射替代法（标准喇叭 + 功率计）',
    };
    return [
      `# 《天线验证计划书》— ${activeCase.name}`,
      ``,
      `## 1. 指标与约束`,
      `- 工作频率：${activeCase.freqGhz} GHz · 最大口径 D_a = ${activeCase.daM} m（${activeCase.sizeLambda}λ）`,
      `- 远场理论门槛 2D²/λ = **${audit.ffDist.toFixed(2)} m**`,
      `- 预期总辐射效率：${(efficiency * 100).toFixed(0)}% · 副瓣测量目标：−${targetSllDb} dB（需静区杂散 ≤ ${audit.reqRefl.toFixed(1)} dB）`,
      ``,
      `## 2. 仿真路线（CEM 选型与收敛）`,
      `- 主求解器：**${cemMethod}** · 网格密度：λ/${nLambda}`,
      `- 网格收敛：执行一次网格翻倍（λ/${nLambda} → λ/${nLambda * 2}）复核谐振频率漂移 < 1%`,
      ``,
      `## 3. 暗室测量场地与 ECC 方案`,
      `- 测试场型：**${rangeNames[testRange]}**`,
      `- ECC 评估法：${eccMethod === 'pattern' ? '三维方向图重叠积分（规避 M3 误差）' : eccMethod === 's_param' ? '端口 S 参数法' : '单波束阵列/反射面不适用'}`,
      ``,
      `## 4. 校准与增益定标`,
      `- VNA 校准：端口参考面单端口 SOL（或 OTA 替代链路定标）`,
      `- 增益测法：**${gainNames[gainMethod]}**`,
      ``,
      `## 5. 不确定度预算（RSS）与仿真核验准则`,
      `- 合成标准不确定度：**u_c = ±${audit.budget.combinedDb.toFixed(2)} dB**（k = 2 扩展不确定度 **±${audit.budget.expandedK2Db.toFixed(2)} dB**）`,
      `- 差异归因顺序：|G_sim − G_meas| ≤ 2u_c 判为一致；超差先查连接器/馈线与 VNA 校准，再查材料 ε_r 与加工公差。`,
      audit.blockers.length > 0
        ? `\n> ⚠️ 以下物理约束尚未满足：${audit.blockers.map((b) => b.title).join('；')}`
        : `\n> ✅ 物理合法性审查通过（0 项硬性违规）。`,
    ].join('\n');
  }, [activeCase, audit, cemMethod, nLambda, testRange, rangeM, eccMethod, efficiency, gainMethod, targetSllDb]);

  const handleCopy = () => {
    navigator.clipboard?.writeText(markdownReport).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    });
  };

  const handleDownload = () => {
    const blob = new Blob([markdownReport], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `天线验证计划书_${activeCase.id}.md`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const gradeChallenge = (ch: ChallengeItem) => {
    const val = Number(answers[ch.id]);
    const ok = Number.isFinite(val) && Math.abs(val - ch.target) <= ch.tolerance;
    setGraded((prev) => ({ ...prev, [ch.id]: ok ? 'pass' : 'fail' }));
    onChallengeScore?.(ch.id, ok ? 100 : 0);
  };

  return (
    <MathProse>
    <div className="sb wide" id="sb-workshop">
      <div className="sb-h">
        <div className="sb-h-l">
          <span className="sb-tag">8.W</span>
          <span className="sb-title">综合工程设计实验：天线仿真与暗室测量验证方案（含物理约束校验）</span>
        </div>
        <div className="sb-h-r">
          <span
            className="num"
            style={{
              fontSize: 11.5,
              fontWeight: 600,
              color: audit.blockers.length > 0 ? 'var(--c-warn)' : 'var(--c-ok)',
            }}
          >
            {audit.blockers.length > 0 ? `${audit.blockers.length} 项物理约束未通过` : '物理审查通过'}
          </span>
        </div>
      </div>

      {/* Case Switcher W1 / W2 / W3 */}
      <div className="sb-ctrl" style={{ display: 'flex', flexWrap: 'wrap', gap: 8, alignItems: 'center' }}>
        <span style={{ fontSize: 12, fontWeight: 500, color: 'var(--c-ink2)' }}>选择工程案例：</span>
        {CH08_WORKSHOP_CASES.map((c) => (
          <button
            key={c.id}
            type="button"
            className={`ibtn sm${caseId === c.id ? ' on' : ''}`}
            onClick={() => selectCase(c)}
          >
            {c.id} · {c.name}
          </button>
        ))}
        {/* Quick trap demo buttons */}
        {caseId === 'W3' && (
          <button
            type="button"
            className="ibtn sm"
            style={{ marginLeft: 'auto', borderColor: 'var(--c-warn)', color: 'var(--c-warn)' }}
            onClick={() => {
              setTestRange('far_field');
              setRangeM(10);
            }}
          >
            <AlertTriangle size={12} />
            测试边界：置于 10 m 远场暗室
          </button>
        )}
        {caseId === 'W1' && (
          <button
            type="button"
            className="ibtn sm"
            style={{ marginLeft: 'auto', borderColor: 'var(--c-warn)', color: 'var(--c-warn)' }}
            onClick={() => {
              setEccMethod('s_param');
              setEfficiency(0.35);
            }}
          >
            <AlertTriangle size={12} />
            试探：35% 效率用 S 参数算 ECC
          </button>
        )}
      </div>

      <div className="sb-b">
        {/* Case Brief */}
        <div
          style={{
            padding: '10px 14px',
            borderRadius: 8,
            background: 'var(--c-bg2)',
            border: '1px solid var(--c-rule)',
            marginBottom: 14,
            fontSize: 13,
            lineHeight: '21px',
            color: 'var(--c-ink)',
          }}
        >
          <strong>{activeCase.id} 背景：</strong>
          {activeCase.brief}
        </div>

        <div style={{ marginBottom: 14 }}>
          <WorkshopVisualShowcase
            chapter={8}
            caseId={caseId}
            liveMetrics={[
              { label: '频率', value: `${activeCase.freqGhz} GHz` },
              { label: '口径 D_a', value: `${activeCase.daM} m (${activeCase.sizeLambda}λ)` },
              { label: '远场门槛', value: `${audit.ffDist.toFixed(1)} m` },
              { label: '合成不确定度', value: `±${audit.budget.combinedDb.toFixed(2)} dB` },
            ]}
          />
        </div>

        {/* Physics Interceptors & Warnings */}
        {audit.blockers.map((b) => (
          <div
            key={b.code}
            style={{
              marginBottom: 10,
              padding: '10px 14px',
              borderRadius: 8,
              border: '1.5px solid var(--c-warn)',
              background: 'color-mix(in srgb, var(--c-warn) 9%, var(--c-panel))',
              display: 'flex',
              gap: 10,
              alignItems: 'flex-start',
            }}
          >
            <ShieldAlert size={18} style={{ color: 'var(--c-warn)', flexShrink: 0, marginTop: 2 }} />
            <div>
              <div style={{ fontSize: 13, fontWeight: 600, color: 'var(--c-warn)' }}>{b.title}</div>
              <div style={{ fontSize: 12.5, lineHeight: '19px', color: 'var(--c-ink)', marginTop: 2 }}>{b.detail}</div>
            </div>
          </div>
        ))}

        {audit.warnings.map((w) => (
          <div
            key={w.code}
            style={{
              marginBottom: 10,
              padding: '9px 12px',
              borderRadius: 8,
              border: '1px solid var(--c-approx)',
              background: 'color-mix(in srgb, var(--c-approx) 8%, var(--c-panel))',
              fontSize: 12.5,
              lineHeight: '19px',
              color: 'var(--c-ink)',
            }}
          >
            <strong style={{ color: 'var(--c-approx)' }}>工程提示 · {w.title}：</strong>
            {w.detail}
          </div>
        ))}

        {/* 6-Node Verification Plan Canvas */}
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))',
            gap: 12,
            marginBottom: 16,
          }}
        >
          {/* Node 1: Spec & Risk */}
          <div className="ro" style={{ padding: 12 }}>
            <div className="ro-k" style={{ fontWeight: 600, color: 'var(--c-ink)' }}>Node 1 · 指标与几何门槛</div>
            <div className="num" style={{ fontSize: 12, marginTop: 6, color: 'var(--c-ink2)', lineHeight: '20px' }}>
              <div>f = {activeCase.freqGhz} GHz · D_a = {activeCase.daM} m</div>
              <div>远场 2D²/λ = <strong>{audit.ffDist.toFixed(2)} m</strong></div>
              <div>−{targetSllDb} dB 副瓣需静区 ≤ <strong>{audit.reqRefl.toFixed(1)} dB</strong></div>
            </div>
          </div>

          {/* Node 2: CEM Solver & Mesh */}
          <div className="ro" style={{ padding: 12 }}>
            <div className="ro-k" style={{ fontWeight: 600, color: 'var(--c-ink)' }}>Node 2 · CEM 算法与网格</div>
            <div style={{ display: 'flex', gap: 4, marginTop: 8, flexWrap: 'wrap' }}>
              {(['MoM', 'FEM', 'FDTD'] as const).map((m) => (
                <button key={m} type="button" className={`ibtn sm${cemMethod === m ? ' on' : ''}`} onClick={() => setCemMethod(m)}>
                  {m}
                </button>
              ))}
            </div>
            <div style={{ display: 'flex', gap: 4, marginTop: 6 }}>
              {[10, 20, 30].map((nl) => (
                <button key={nl} type="button" className={`ibtn sm${nLambda === nl ? ' on' : ''}`} onClick={() => setNLambda(nl)}>
                  λ/{nl}
                </button>
              ))}
            </div>
          </div>

          {/* Node 3: Test Range */}
          <div className="ro" style={{ padding: 12 }}>
            <div className="ro-k" style={{ fontWeight: 600, color: 'var(--c-ink)' }}>Node 3 · 暗室场型与测距</div>
            <div style={{ display: 'flex', gap: 4, marginTop: 8, flexWrap: 'wrap' }}>
              {(
                [
                  ['far_field', '远场暗室'],
                  ['catr', '紧缩场'],
                  ['planar_nf', '平面近场'],
                  ['spherical_nf', '球面近场'],
                ] as const
              ).map(([id, l]) => (
                <button key={id} type="button" className={`ibtn sm${testRange === id ? ' on' : ''}`} onClick={() => setTestRange(id)}>
                  {l}
                </button>
              ))}
            </div>
            {testRange === 'far_field' && (
              <label style={{ display: 'block', marginTop: 8, fontSize: 11 }}>
                <span>暗室长度 R = {rangeM.toFixed(1)} m</span>
                <input
                  type="range"
                  min={1}
                  max={130}
                  step={1}
                  value={rangeM}
                  onChange={(e) => setRangeM(Number(e.target.value))}
                  style={{ width: '100%' }}
                />
              </label>
            )}
          </div>

          {/* Node 4: ECC & Efficiency */}
          <div className="ro" style={{ padding: 12 }}>
            <div className="ro-k" style={{ fontWeight: 600, color: 'var(--c-ink)' }}>Node 4 · ECC 与效率方案</div>
            <div style={{ display: 'flex', gap: 4, marginTop: 8, flexWrap: 'wrap' }}>
              {(
                [
                  ['pattern', '3D 方向图积分'],
                  ['s_param', 'S 参数法'],
                  ['na', '不适用'],
                ] as const
              ).map(([id, l]) => (
                <button key={id} type="button" className={`ibtn sm${eccMethod === id ? ' on' : ''}`} onClick={() => setEccMethod(id)}>
                  {l}
                </button>
              ))}
            </div>
            <label style={{ display: 'block', marginTop: 8, fontSize: 11 }}>
              <span>预期总效率：{(efficiency * 100).toFixed(0)}%</span>
              <input
                type="range"
                min={0.2}
                max={0.98}
                step={0.05}
                value={efficiency}
                onChange={(e) => setEfficiency(Number(e.target.value))}
                style={{ width: '100%' }}
              />
            </label>
          </div>

          {/* Node 5: Gain & VNA Calibration */}
          <div className="ro" style={{ padding: 12 }}>
            <div className="ro-k" style={{ fontWeight: 600, color: 'var(--c-ink)' }}>Node 5 · 校准与增益测法</div>
            <div style={{ display: 'flex', gap: 4, marginTop: 8, flexWrap: 'wrap' }}>
              {(
                [
                  ['comparison', '增益比较法'],
                  ['three_antenna', '三天线法'],
                  ['ota_substitution', 'OTA 替代法'],
                ] as const
              ).map(([id, l]) => (
                <button key={id} type="button" className={`ibtn sm${gainMethod === id ? ' on' : ''}`} onClick={() => setGainMethod(id)}>
                  {l}
                </button>
              ))}
            </div>
          </div>

          {/* Node 6: RSS Uncertainty Budget */}
          <div className="ro" style={{ padding: 12 }}>
            <div className="ro-k" style={{ fontWeight: 600, color: 'var(--c-ink)' }}>Node 6 · RSS 不确定度汇总</div>
            <div className="ro-v num" style={{ fontSize: 15, marginTop: 6, color: 'var(--c-geom)' }}>
              u_c = ±{audit.budget.combinedDb.toFixed(2)} dB
            </div>
            <div className="num" style={{ fontSize: 11, color: 'var(--c-ink3)' }}>
              95% 置信 (k=2)：±{audit.budget.expandedK2Db.toFixed(2)} dB
            </div>
            <div className="unc-bar" style={{ marginTop: 6 }}>
              <div className="unc-bar-fill" style={{ width: `${Math.min(100, (audit.budget.combinedDb / 1.2) * 100)}%` }} />
            </div>
          </div>
        </div>

        {/* Live Markdown Plan Output */}
        <div style={{ background: 'var(--c-bg2)', border: '1px solid var(--c-rule)', borderRadius: 10, padding: 14, marginBottom: 18 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8, flexWrap: 'wrap', gap: 8 }}>
            <span style={{ fontSize: 12.5, fontWeight: 600, color: 'var(--c-ink)' }}>
              可导出交付物：《天线验证计划书》Markdown 实时预览
            </span>
            <div style={{ display: 'flex', gap: 6 }}>
              <button type="button" className="ibtn sm" onClick={handleCopy}>
                {copied ? <Check size={12} /> : <Copy size={12} />}
                {copied ? '已复制' : '复制计划书'}
              </button>
              <button type="button" className="ibtn sm on" onClick={handleDownload}>
                <Download size={12} />
                下载 .md
              </button>
            </div>
          </div>
          <pre
            className="num"
            style={{
              margin: 0,
              padding: 12,
              borderRadius: 6,
              background: 'var(--c-panel)',
              border: '1px solid var(--c-rule)',
              fontSize: 11.5,
              lineHeight: '19px',
              whiteSpace: 'pre-wrap',
              color: 'var(--c-ink2)',
              maxHeight: 220,
              overflowY: 'auto',
            }}
          >
            {markdownReport}
          </pre>
        </div>

        {/* 4 Auto-Graded Engineering Challenges C1 - C4 */}
        <div>
          <div style={{ fontSize: 13.5, fontWeight: 600, color: 'var(--c-ink)', marginBottom: 10 }}>
            四道参数化验证练习（实时自动核验）
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: 12 }}>
            {CHALLENGES.map((ch) => {
              const status = graded[ch.id];
              return (
                <div
                  key={ch.id}
                  style={{
                    padding: 12,
                    borderRadius: 9,
                    background: 'var(--c-bg2)',
                    border: `1px solid ${status === 'pass' ? 'var(--c-ok)' : status === 'fail' ? 'var(--c-warn)' : 'var(--c-rule)'}`,
                    display: 'flex',
                    flexDirection: 'column',
                    justifyContent: 'space-between',
                    gap: 8,
                  }}
                >
                  <div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 4 }}>
                      <span style={{ fontSize: 12.5, fontWeight: 600, color: 'var(--c-ink)' }}>{ch.title}</span>
                      {status === 'pass' && <CheckCircle2 size={15} style={{ color: 'var(--c-ok)' }} />}
                    </div>
                    <div style={{ fontSize: 12, lineHeight: '19px', color: 'var(--c-ink2)' }}>{ch.prompt}</div>
                  </div>

                  <div>
                    <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
                      <input
                        type="number"
                        step="any"
                        placeholder={`输入数值 (${ch.unit})`}
                        value={answers[ch.id] ?? ''}
                        onChange={(e) => setAnswers((prev) => ({ ...prev, [ch.id]: e.target.value }))}
                        style={{
                          flex: 1,
                          height: 30,
                          padding: '0 8px',
                          borderRadius: 6,
                          border: '1px solid var(--c-rule)',
                          background: 'var(--c-panel)',
                          color: 'var(--c-ink)',
                          fontSize: 12,
                          fontFamily: 'var(--font-mono)',
                        }}
                      />
                      <span className="num" style={{ fontSize: 11.5, color: 'var(--c-ink3)' }}>{ch.unit}</span>
                      <button type="button" className="ibtn sm on" onClick={() => gradeChallenge(ch)}>
                        核验
                      </button>
                    </div>
                    {status === 'pass' && (
                      <div style={{ fontSize: 11.5, color: 'var(--c-ok)', marginTop: 6 }}>{ch.solution}</div>
                    )}
                    {status === 'fail' && (
                      <div style={{ fontSize: 11.5, color: 'var(--c-warn)', marginTop: 6 }}>提示：{ch.hint}</div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
      </MathProse>
  );
}
