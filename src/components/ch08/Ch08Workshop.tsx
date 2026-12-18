import { assessMeasurement } from '../../chapters/ch08/acceptance.ts';
import {Evidence} from '../../chapters/ch08/Evidence.tsx';
import type {DesignBook} from '../../chapters/ch08/SharedDesign.tsx';
import {names, linkResult, phoneResult, type Plan, type Design, type Lab} from '../../chapters/ch08/design.ts';
import { useEffect, useMemo, useState } from 'react';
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
  book:DesignBook;
  preset?:Plan;
  current:Design;
  onSnapshot:(p:Plan)=>void;
  onAudit:(audit:{uncertainty:number;notes:string[]})=>void;
  onChallengeScore?: (id: string, score: number) => void;
}

interface ChallengeItem {
  id: 'C1' | 'C2' | 'C3' | 'C4';
  title: string;
  prompt: string;
  unit: string;
  hint: string;
  solution: string;
}

const CHALLENGES: ChallengeItem[] = [
  {
    id: 'C1',
    title: 'C1 · 手机 MIMO 间距下限',
    prompt: '3.5 GHz（λ ≈ 85.7 mm）三维均匀来波下，两根无耗共轭匹配半波振子，同时要求 ECC ≤ 0.1 且总效率 η_tot ≥ 80%，中心间距最小可取多少毫米？按 0.1 mm 向上取整。',
    unit: 'mm',
    hint: '按连续间距复算，先找到 80% 门槛在 0.199λ 与 0.200λ 之间的哪个位置。',
    solution: '最小间距约 17.063 mm。按 0.1 mm 选 17.1 mm，退到 17.0 mm 时总效率会低于 80%。',
  },
  {
    id: 'C2',
    title: 'C2 · 1.2 m 反射面最小远场暗室长度',
    prompt: '12 GHz 下测口径 D = 1.2 m 的抛物面反射面，按 2D²/λ 准则所需最小远场距离是多少米？按 0.1 m 向上取整。',
    unit: 'm',
    hint: 'λ = c / f = 0.02498 m，代入 R = 2 D² / λ。',
    solution: '用未舍入的波长算得约 115.2798 m，按 0.1 m 取 115.3 m。',
  },
  {
    id: 'C3',
    title: 'C3 · 低副瓣暗室静区反射要求',
    prompt: '要以 ≤ 1 dB 误差测准 −30 dB 副瓣，暗室静区反射电平最高允许多少 dB？相长、相消都要满足，按 0.1 dB 向下取整，输入负数。',
    unit: 'dB',
    hint: '相消更严格，取 20 log₁₀(1 − 10^(−1/20)) − 30。',
    solution: '相消情况给出的上限约 −49.2715 dB。按 0.1 dB 取 −49.3 dB。',
  },
  {
    id: 'C4',
    title: 'C4 · 三天线法反解增益 G_A',
    prompt: '10 GHz、R = 5 m（FSPL = 66.43 dB），测得 S₂₁(AB) = −32 dB，S₂₁(AC) = −35 dB，S₂₁(BC) = −38 dB，求天线 A 增益（dBi）。',
    unit: 'dBi',
    hint: 'G_A = ½ [S₂₁(AB) + S₂₁(AC) − S₂₁(BC) + FSPL]。',
    solution: '采用未舍入的路径损耗代入，约为 18.71 dBi（别忘附带 ±0.27 dB 不确定度）。',
  },
];

export function Ch08Workshop({ onChallengeScore, book, preset, onSnapshot, current, onAudit }: Ch08WorkshopProps) {
  const [caseId, setCaseId] = useState<'W1' | 'W2' | 'W3'>('W1');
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
  const [targetSllDb, setTargetSllDb] = useState(20);
  const [refDb,setRefDb]=useState(.25);
  const {saved,captions}=book;
  useEffect(()=>{
    if(!preset) return;
    setCaseId(preset.caseId); setCemMethod(preset.cemMethod); setNLambda(preset.nLambda);
    setTestRange(preset.testRange); setRangeM(preset.rangeM); setEccMethod(preset.eccMethod);
    setEfficiency(preset.efficiency); setGainMethod(preset.gainMethod); setTargetSllDb(preset.targetSllDb);
    setRefDb(preset.refDb);
  },[preset]);
  useEffect(()=>{
    onSnapshot({caseId,cemMethod,nLambda,testRange,rangeM,eccMethod,efficiency,gainMethod,targetSllDb,refDb});
  },[onSnapshot,caseId,cemMethod,nLambda,testRange,rangeM,eccMethod,efficiency,gainMethod,targetSllDb,refDb]);
  const [copied, setCopied] = useState(false);

  // Challenges C1-C4 state
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [graded, setGraded] = useState<Partial<Record<string, ReturnType<typeof assessMeasurement>>>>({});

  const selectCase = (c: Ch08WorkshopCase) => {
    if(caseId===c.id) return;
    setRefDb(.25);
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
    const scan=saved.S6;
    const w3=activeCase.id==='W3';
    const useScan=w3 && scan?.autPreset==='circ_dish' && Math.abs((scan.daLambda??0)-1.2*12/.299792458)<.05;
    const step=useScan?scan.spacingLambda!:.5;
    const width=useScan?Math.ceil(scan.scanLambda!/step-1e-9)*step*.299792458/12:undefined;
    const nfPlan = planNearFieldScan({
      daM: activeCase.daM,
      freqGhz: activeCase.freqGhz,
      probeDistM: useScan ? scan.probeDistLambda!*.299792458/12 : w3 ? 0.15 : 0.05,
      scanSizeM:width,
      targetValidAngleDeg: 30,
      spacingLambda: step,
    });
    const reqRefl = requiredReflectivityForSllDb(targetSllDb, 1.0, 'both');

    const budget = rssUncertaintyBudget([
      { id: 'ref', label: gainMethod === 'three_antenna' ? 'VNA S₂₁ 幅度精度' : '标准增益喇叭定标', sigmaDb: gainMethod === 'three_antenna' ? 0.15 : refDb },
      { id: 'range', label: testRange === 'far_field' ? '有限距离相位误差' : '扫描截断 / 静区锥削', sigmaDb: testRange === 'far_field' && rangeM < ffDist ? 0.85 : 0.1 },
      { id: 'refl', label: '暗室静区反射波纹', sigmaDb: 0.09 },
      { id: 'mismatch', label: '端口失配与连接重复性', sigmaDb: 0.13 },
      { id: 'align', label: '对准与极化交叉误差', sigmaDb: 0.08 },
    ]);

    const blockers: Array<{ code: string; title: string; detail: string }> = [];
    const warnings: Array<{ code: string; title: string; detail: string }> = [];

    function stop(code:string,title:string,detail:string){blockers.push({code,title,detail})}
    if(activeCase.id==='W1'){
      if(!saved.S2) stop('PAIR','缺少间距与方向图依据','先采用 S2 的一组参照值，核对 20 mm、ECC 与总效率。');
      else {
        const p=phoneResult(saved.S2);
        if(p.issues.length) stop('PAIR',p.issues.join('、'),'返回 S2，分别调间距、损耗和来波分布。更新参照后仍要测整机。');
      }
      if(!saved.S1||saved.S1.nt!==2||saved.S1.nr!==2) stop('LINK','还缺 2×2 信道对照','用 S1 记录 2×2 样本。端口测量不提供空中信道矩阵。');
      if(efficiency<.6) stop('ETA','整机预期总效率低于 60%','参照振子与整机分开记录。修改结构后，重估带外壳和电池的效率。');
      if(eccMethod==='na') stop('ECC','还缺 ECC 评价方法','选取三维复方向图积分，注明两种极化与来波权重。');
      if(testRange==='planar_nf') stop('ANGLE','单面扫描没有覆盖背面','改用球面或多探头测量，或安排完整转台角度覆盖。');
    }
    if (activeCase.id==='W1'&&saved.S1?.nt===2&&saved.S1.nr===2) {
      const link=linkResult(saved.S1);
      if(link.second<1e-7 || link.contribution<1)
        warnings.push({code:'STREAM',title:link.second<1e-7?'当前样本只提供一路信息':'当前第二路信噪比较低',
          detail:'通过的是复测计划。先到多个地点测两组导频和噪声，再评估双流可用性。'});
    }
    if(w3){
      if(budget.combinedDb>.3) stop('BUDGET','合成标准不确定度超过 0.30 dB','调整定标项，检查所需标准件精度并重新合成。');
      if(testRange==='planar_nf'){
        if(!useScan) stop('SIZE','尚无匹配的 1.2 m 圆口径扫描记录','下方给出参考点数。请在 S6 应用 12 GHz 圆口径计划并采用该记录。');
        else {
          if(scan.phaseLost) stop('PHASE','扫描丢失了相位','回到 S6 恢复复场，重新采用扫描记录。');
          if(step>.5) stop('STEP','扫描间隔可能混叠','按完整可见传播谱，间距取不大于半波长，并留意掠射边界。');
          if(nfPlan.validAngleDeg<30-1e-6) stop('CROP','覆盖不到 ±30°','增加扫描宽度或调整探距。加密采样不能替代加宽扫描面。');
        }
      } else if(testRange!=='spherical_nf'){
        const site=saved.S5;
        if(site?.freqGhz!==12||Math.abs((site.daM??0)-1.2)>.001||site.mode!==testRange||
          testRange==='far_field'&&Math.abs(site.rangeM!-rangeM)>.05) stop('SITE','缺少相同几何条件下的场地记录','在 S5 调整测距或准直条件，再采用并按 S5 试算。');
        else if(site.reflDb!>reqRefl) stop('REFL','残余反射超出副瓣误差预算','在 S5 降低反射，按最坏相消误差重新核对。');
      }
    }
    // Interceptor 1: "暗室不够长" (physics_violation)
    if (testRange === 'far_field' && rangeM < ffDist) {
      blockers.push({
        code: 'PHYSICS_VIOLATION_RANGE',
        title: `物理约束校验：暗室测试距离不足（需要 ${ffDist.toFixed(1)} m，当前仅 ${rangeM.toFixed(1)} m）`,
        detail: `边缘二次相位差高达 ${edgeErr.toFixed(1)}°（远超 22.5° 上限），方向图零点和测得的增益可能偏离远场值。请切换为平面近场扫描或紧缩场 CATR。`,
      });
    }

    // Interceptor 2: "有耗天线用 S 参数算 ECC" (M3)
    if (eccMethod === 's_param' && (activeCase.id==='W1'||efficiency < .6)) {
      blockers.push({
        code: 'PHYSICS_VIOLATION_M3',
        title: `物理约束校验：没有无耗与均匀来波的依据，不能只用 S 参数验收 ECC`,
        detail: 'S 参数 ECC 公式假设天线 100% 无耗（A2）。高欧姆与介质损耗会吸收耦合能量，造成 |S₂₁| 偏低的假象，导致 ECC 被严重低估。必须切换为三维方向图重叠积分（球面近场 / 多探头 OTA）。',
      });
    }

    // Interceptor 3: W2 chip-integrated AiP cannot directly attach VNA coax for three-antenna
    if (activeCase.id === 'W2' && gainMethod !== 'ota_substitution') {
      blockers.push({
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

    return { step, useScan, ffDist, edgeErr, cemScale, disp, nfPlan, reqRefl, budget, blockers, warnings };
  }, [saved, refDb, activeCase, cemMethod, nLambda, testRange, rangeM, eccMethod, efficiency, gainMethod, targetSllDb]);

  // Live Markdown Report Generator
  const markdownReport = useMemo(() => {
    const rangeNames = {
      far_field: `远场暗室 (R = ${rangeM.toFixed(1)} m)`,
      catr: '紧缩场 CATR（偏置抛物反射面准直）',
      planar_nf: `平面近场扫描（Δ = ${audit.step}λ, L = ${audit.nfPlan.scanSizeM.toFixed(2)} m, ${audit.nfPlan.pointsPerAxis}×${audit.nfPlan.pointsPerAxis} 点）`,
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
      `- 预期总辐射效率：${(efficiency * 100).toFixed(0)}% · 副瓣测量目标：−${targetSllDb} dB（按双边误差，静区杂散 ≤ ${audit.reqRefl.toFixed(1)} dB）`,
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
      gainMethod==='ota_substitution'?'- 用标准天线与功率计对 OTA 链路定标。':'- 反射测量在端口面进行 SOL 校准，传输测量另做双端口校准。',
      `- 增益测法：**${gainNames[gainMethod]}**`,
      ``,
      `## 5. 不确定度预算（RSS）与仿真核验准则`,
      `- 合成标准不确定度：**u_c = ${audit.budget.combinedDb.toFixed(2)} dB**（k = 2 扩展不确定度 **±${audit.budget.expandedK2Db.toFixed(2)} dB**）`,
      `- 若仿真误差可忽略，按 2u_c 初筛仿真与实测的差异。比较两次测量要计入协方差。`,
      '## 6. 本章采用的实验记录（模型对照，不能替代整机实测）',
      ...Object.entries(captions).filter(([k])=>k!=='plan').map(([k,v])=>'- '+names[k as Lab]+'　'+v),
      caseId==='W1'?'下一步分别测整机效率、双极化嵌入式方向图和多场景导频。一个瞬时信道不代表所有环境。':
        caseId==='W2'?'在 ±60° 扫描范围内实测 EIRP 和波束指向。':'复测弱副瓣、动态范围、探头修正和角域覆盖。',
      ...audit.warnings.map(w=>'- 注意　'+w.title),
      audit.blockers.length > 0
        ? `\n> ⚠️ 以下物理约束尚未满足：${audit.blockers.map((b) => b.title).join('；')}`
        : `\n> ✅ 计划检查通过，仍需实测。`,
    ].join('\n');
  }, [activeCase, captions, caseId, audit, cemMethod, nLambda, testRange, rangeM, eccMethod, efficiency, gainMethod, targetSllDb]);

  useEffect(()=>{
    const problems=[...audit.blockers,...audit.warnings].map(x=>x.title+'。'+x.detail);
    onAudit({uncertainty:audit.budget.combinedDb,notes:[
      activeCase.name+'。'+ activeCase.brief,
      ...problems, audit.blockers.length?'目前仍有待核对的条件。':'计划检查通过，仍需实测。'
    ]});
  },[onAudit,activeCase,audit]);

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
    const result = assessMeasurement(ch.id,answers[ch.id] ?? '');
    setGraded((prev) => ({ ...prev, [ch.id]:result }));
    onChallengeScore?.(ch.id, result.ok ? 100 : 0);
  };

  return (
    <MathProse>
    <div className="sb wide" id="sb-workshop">
      <div className="sb-h">
        <div className="sb-h-l">
          <span className="sb-tag">8.8</span>
          <span className="sb-title">把一份天线设计送去验证</span>
        </div>
        <div className="sb-h-r">
          <span
            className="num"
            style={{
              fontSize: 11.5,
              fontWeight: 600,
              color: audit.blockers.length || audit.warnings.length ? 'var(--c-warn)' : 'var(--c-ok)',
            }}
          >
            {audit.blockers.length > 0 ? `${audit.blockers.length} 项待核对` : audit.warnings.some(w=>w.code==='STREAM') ? '计划可复测，双流证据不足' : '计划可复测，待实证'}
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
        <Evidence key={caseId} book={book} current={current} caseId={caseId} onApply={setEfficiency}
          onMesh={setNLambda} onRange={(r,m)=>{setTestRange(r); if(m!==undefined)setRangeM(m)}}/>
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
          <strong>{activeCase.id} 任务　</strong>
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
            <div className="ro-k" style={{ fontWeight: 600, color: 'var(--c-ink)' }}>① 指标与几何门槛</div>
            <div className="num" style={{ fontSize: 12, marginTop: 6, color: 'var(--c-ink2)', lineHeight: '20px' }}>
              <div>f = {activeCase.freqGhz} GHz · D_a = {activeCase.daM} m</div>
              <div>远场 2D²/λ = <strong>{audit.ffDist.toFixed(2)} m</strong></div>
              <div>−{targetSllDb} dB 副瓣需静区 ≤ <strong>{audit.reqRefl.toFixed(1)} dB</strong></div>
            </div>
          </div>

          {/* Node 2: CEM Solver & Mesh */}
          <div className="ro" style={{ padding: 12 }}>
            <div className="ro-k" style={{ fontWeight: 600, color: 'var(--c-ink)' }}>② CEM 算法与网格</div>
            <div style={{ display: 'flex', gap: 4, marginTop: 8, flexWrap: 'wrap' }}>
              {(['MoM', 'FEM', 'FDTD'] as const).map((m) => (
                <button key={m} type="button" className={`ibtn sm${cemMethod === m ? ' on' : ''}`} onClick={() => setCemMethod(m)}>
                  {m}
                </button>
              ))}
            </div>
            <div style={{ display: 'flex', gap: 4, marginTop: 6 }}>
              {Array.from(new Set([10, 20, 30,nLambda])).map((nl) => (
                <button key={nl} type="button" className={`ibtn sm${nLambda === nl ? ' on' : ''}`} onClick={() => setNLambda(nl)}>
                  λ/{nl}
                </button>
              ))}
            </div>
          </div>

          {/* Node 3: Test Range */}
          <div className="ro" style={{ padding: 12 }}>
            <div className="ro-k" style={{ fontWeight: 600, color: 'var(--c-ink)' }}>③ 暗室场型与测距</div>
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
                  min={0.5}
                  max={150}
                  step={0.1}
                  value={rangeM}
                  onChange={(e) => setRangeM(Number(e.target.value))}
                  style={{ width: '100%' }}
                />
              </label>
            )}
          </div>

          {/* Node 4: ECC & Efficiency */}
          <div className="ro" style={{ padding: 12 }}>
            <div className="ro-k" style={{ fontWeight: 600, color: 'var(--c-ink)' }}>④ ECC 与效率方案</div>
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
              <span>{caseId==='W1'?'整机总效率假设':'预期总效率'}　{(efficiency * 100).toFixed(1)}%</span>
              <input
                type="range"
                min={0}
                max={1}
                step={0.01}
                value={efficiency}
                onChange={(e) => setEfficiency(Number(e.target.value))}
                style={{ width: '100%' }}
              />
            </label>
          </div>

          {/* Node 5: Gain & VNA Calibration */}
          <div className="ro" style={{ padding: 12 }}>
            <div className="ro-k" style={{ fontWeight: 600, color: 'var(--c-ink)' }}>⑤ 校准与增益测法</div>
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
            <div className="ro-k" style={{ fontWeight: 600, color: 'var(--c-ink)' }}>⑥ 合成不确定度（各项独立）</div>
            {gainMethod!=='three_antenna'&&<label className="e8-budget">
              标准天线定标 {refDb.toFixed(2)} dB
              <input type="range" min={.05} max={.5} step={.01} value={refDb} onChange={e=>setRefDb(+e.target.value)}/>
            </label>}
            <div className="ro-v num" style={{ fontSize: 15, marginTop: 6, color: 'var(--c-geom)' }}>
              u_c = {audit.budget.combinedDb.toFixed(2)} dB
            </div>
            <div className="num" style={{ fontSize: 11, color: 'var(--c-ink3)' }}>
              扩展不确定度 (k=2)：±{audit.budget.expandedK2Db.toFixed(2)} dB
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
              const status = !graded[ch.id] ? null : graded[ch.id]?.ok ? 'pass' : 'fail';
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
                        aria-label={ch.title}
                        onChange={(e) => {
                          const next = e.target.value;
                          setAnswers((prev) => ({ ...prev, [ch.id]: next }));
                          setGraded((prev) => ({ ...prev, [ch.id]: undefined }));
                        }}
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
                    {graded[ch.id]?.detail && <div role="status" style={{fontSize:12,marginTop:6}}>{graded[ch.id]?.detail}</div>}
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
