import { useEffect, useMemo, useState } from 'react';
import { AlertTriangle, Plus, RotateCcw, Trash2 } from 'lucide-react';
import {
  AdaptiveScene,
  BeamAlgo,
  InterfererSpec,
  arrayPatternDb,
  buildCovariance,
  computeOutputSinrDb,
  conventionalWeights,
  eigSpread,
  mvdrWeights,
  nullProjectionWeights,
  runLms,
  sampleMvdrWeights,
  steeringVector,
} from '../../kernel/mimo/index.ts';
import { MathProse } from '../RichText.tsx';
import { HardwareSpecimenStrip } from '../HardwareSpecimenStrip.tsx';
import { SANDBOX_HARDWARE } from '../../data/hardwareRealismCatalog.ts';

export interface S3Preset {
  n?: number;
  algo?: BeamAlgo;
  thetaSDeg?: number;
  interferers?: InterfererSpec[];
  mu?: number;
  steerErrorDeg?: number;
  diagLoading?: number;
  sinrDb?: number;
  windowAvgSinrDb?: number;
  _nonce?: number;
}

interface S3AdaptiveBeamBenchProps {
  onSnapshot?: (value: S3Preset) => void;
  preset?: S3Preset | null;
  onGateG2Pass?: () => void;
}

const ALGO_OPTIONS: Array<{ id: BeamAlgo; label: string }> = [
  { id: 'conventional', label: '常规延迟求和' },
  { id: 'null_projection', label: '零点投影 (Ch5)' },
  { id: 'mvdr', label: 'MVDR (精确 R)' },
  { id: 'mvdr_sample', label: 'MVDR (样本协方差)' },
  { id: 'lms', label: 'LMS 迭代' },
  { id: 'nlms', label: 'NLMS 归一化' },
];

const SEED = 20261203;
const ANGLES = Array.from({ length: 361 }, (_, i) => -90 + i * 0.5);

export function S3AdaptiveBeamBench({ preset, onSnapshot, onGateG2Pass }: S3AdaptiveBeamBenchProps) {
  const [n, setN] = useState(8);
  const [algo, setAlgo] = useState<BeamAlgo>('mvdr');
  const [thetaSDeg, setThetaSDeg] = useState(0);
  const [interferers, setInterferers] = useState<InterfererSpec[]>([{ thetaDeg: 30, inrDb: 20 }]);
  const [logMu, setLogMu] = useState(-3.5); // mu = 10^logMu ≈ 3.16e-4
  const [steerErrorDeg, setSteerErrorDeg] = useState(0);
  const [diagLoading, setDiagLoading] = useState(0);

  useEffect(() => {
    if (!preset) return;
    if ('overload8' in preset && preset.overload8) { setOverloadDemo(); return; }
    if ('inrDb' in preset) {
      setN(8); setThetaSDeg(0); setSteerErrorDeg(0); setDiagLoading(0);
      setInterferers([{thetaDeg:'intfTheta' in preset ? Number(preset.intfTheta) : 30, inrDb:Number(preset.inrDb)}]);
    }
    if (preset.n !== undefined) setN(preset.n);
    if (preset.algo !== undefined) setAlgo(preset.algo);
    if (preset.thetaSDeg !== undefined) setThetaSDeg(preset.thetaSDeg);
    if (preset.interferers !== undefined) setInterferers(preset.interferers);
    if (preset.mu !== undefined) setLogMu(Math.log10(Math.max(1e-5, Math.min(5e-3, preset.mu))));
    if (preset.steerErrorDeg !== undefined) setSteerErrorDeg(preset.steerErrorDeg);
    if (preset.diagLoading !== undefined) setDiagLoading(preset.diagLoading);
  }, [preset]);

  const mu = Math.pow(10, logMu);

  const scene: AdaptiveScene = useMemo(
    () => ({
      n,
      dLambda: 0.5,
      thetaSDeg,
      snrDb: 0,
      interferers,
      steerErrorDeg,
    }),
    [n, thetaSDeg, interferers, steerErrorDeg],
  );

  const result = useMemo(() => {
    const cov = buildCovariance(scene);
    const eig = eigSpread(cov.rTotal);

    const wConv = conventionalWeights(cov.aSNominal);
    const wMvdrExact = mvdrWeights(cov.rTotal, cov.aSNominal, diagLoading);
    const sinrConv = computeOutputSinrDb(wConv, cov.aS, cov.sigmaS2, cov.rIn);
    const sinrMvdrExact = computeOutputSinrDb(wMvdrExact, cov.aS, cov.sigmaS2, cov.rIn);

    const lmsRes = runLms({
      scene,
      mu: algo === 'nlms' ? Math.min(0.6, mu * 300) : mu,
      iters: 1000,
      seed: SEED,
      normalized: algo === 'nlms',
      windowStart: 800,
      windowEnd: 1000,
    });

    let wActive = wMvdrExact;
    if (algo === 'conventional') {
      wActive = wConv;
    } else if (algo === 'null_projection') {
      const intfVecs = interferers.map((it) => steeringVector(n, 0.5, it.thetaDeg));
      wActive = nullProjectionWeights(cov.aSNominal, intfVecs);
    } else if (algo === 'mvdr_sample') {
      wActive = sampleMvdrWeights(scene, Math.max(2 * n, 32), diagLoading, SEED);
    } else if (algo === 'lms' || algo === 'nlms') {
      wActive = lmsRes.weights;
    }

    const sinrActive =
      (algo === 'lms' || algo === 'nlms') && lmsRes.diverged
        ? -120
        : computeOutputSinrDb(wActive, cov.aS, cov.sigmaS2, cov.rIn);

    const patConv = arrayPatternDb(wConv, 0.5, ANGLES, false);
    const patActive =
      (algo === 'lms' || algo === 'nlms') && lmsRes.diverged
        ? ANGLES.map(() => -100)
        : arrayPatternDb(wActive, 0.5, ANGLES, false);

    // Null depth at first interferer (relative to peak at desired angle)
    const firstIntf = interferers[0];
    let nullDepthDb = 0;
    if (firstIntf) {
      const idxS = Math.round((thetaSDeg + 90) * 2);
      const idxI = Math.round((firstIntf.thetaDeg + 90) * 2);
      nullDepthDb = patActive[idxI] - patActive[idxS];
    }

    return {
      eig,
      sinrConv,
      sinrMvdrExact,
      sinrActive,
      patConv,
      patActive,
      lmsRes,
      nullDepthDb,
      overloaded: interferers.length >= n,
    };
  }, [scene, algo, mu, diagLoading, interferers, n, thetaSDeg]);

  const referenceScene = n === 8 && thetaSDeg === 0 && steerErrorDeg === 0 && interferers.length === 1 &&
    interferers[0].thetaDeg === 30 && interferers[0].inrDb === 20;
  function trainAt(logStep: number) {
    setN(8);
    setThetaSDeg(0);
    setSteerErrorDeg(0);
    setInterferers([{ thetaDeg: 30, inrDb: 20 }]);
    setAlgo('lms');
    setLogMu(logStep);
  }

  // Use the same reference condition for the gate and the displayed comparison.
  useEffect(() => {
    if (
      onGateG2Pass &&
      algo === 'lms' &&
      !result.lmsRes.diverged &&
      referenceScene &&
      result.lmsRes.windowAvgSinrDb >= 5.8
    ) {
      onGateG2Pass();
    }
  }, [algo, result.lmsRes.diverged, result.lmsRes.windowAvgSinrDb, referenceScene, onGateG2Pass]);

  const addInterferer = () => {
    if (interferers.length >= 8) return;
    const candidates = [-45, 50, -25, 65, -60, 18, -38, 42];
    const nextAngle = candidates.find((a) => interferers.every((it) => Math.abs(it.thetaDeg - a) > 6)) ?? -30;
    setInterferers((prev) => [...prev, { thetaDeg: nextAngle, inrDb: 20 }]);
  };

  const setOverloadDemo = () => {
    setN(8);
    setAlgo('mvdr');
    setThetaSDeg(0);
    setSteerErrorDeg(0);
    setInterferers([
      { thetaDeg: -65, inrDb: 20 },
      { thetaDeg: -48, inrDb: 20 },
      { thetaDeg: -32, inrDb: 20 },
      { thetaDeg: -16, inrDb: 20 },
      { thetaDeg: 18, inrDb: 20 },
      { thetaDeg: 34, inrDb: 20 },
      { thetaDeg: 50, inrDb: 20 },
      { thetaDeg: 66, inrDb: 20 },
    ]);
  };

  const muToX = (val: number) => {
    const l = Math.log10(Math.max(1e-5, Math.min(5e-3, val)));
    return ((l - -5) / (-2.301 - -5)) * 100;
  };

  useEffect(() => {
    onSnapshot?.({ n, algo, thetaSDeg, interferers, mu, steerErrorDeg, diagLoading, sinrDb: result.sinrActive,
      windowAvgSinrDb: (algo==='lms'||algo==='nlms') && !result.lmsRes.diverged ? result.lmsRes.windowAvgSinrDb : undefined });
  }, [n, algo, thetaSDeg, interferers, mu, steerErrorDeg, diagLoading, result.sinrActive, result.lmsRes.windowAvgSinrDb, onSnapshot]);

  return (
    <MathProse>
    <div className="sb wide" id="sb-s3">
      <div className="sb-h">
        <div className="sb-h-l">
          <span className="sb-tag">S3</span>
          <span className="sb-title">自适应波束成形实验台（MVDR · 零点投影 · LMS 梯度学习）</span>
        </div>
        <div className="sb-h-r">
          <span className="seed-badge">1000 步训练 · 种子 {SEED}</span>
          <button
            type="button"
            className="ibtn sm ghost"
            onClick={() => {
              setN(8);
              setAlgo('mvdr');
              setThetaSDeg(0);
              setInterferers([{ thetaDeg: 30, inrDb: 20 }]);
              setLogMu(-3.5);
              setSteerErrorDeg(0);
              setDiagLoading(0);
            }}
          >
            <RotateCcw size={13} />
            重置
          </button>
        </div>
      </div>

      <HardwareSpecimenStrip
        specimen={SANDBOX_HARDWARE.S3AdaptiveBeamBench}
        variant="sandbox"
        liveStatus={`${n} 元微带线阵 · ${ALGO_OPTIONS.find((o) => o.id === algo)?.label ?? algo} · 期望 ${thetaSDeg}° / ${interferers.length} 个干扰源 · ${algo==='lms'||algo==='nlms'?'末次权值':'当前'} SINR ${result.sinrActive > -90 ? `${result.sinrActive.toFixed(1)} dB` : '发散'}`}
      />

      <div className="e8-action">
        <strong>把一个比信号强 20 dB 的干扰源移过来。固定权值在哪个角度恰好够用？</strong>
        <div className="e8-row">{[30,20,0].map(d=><button type="button" key={d}
          aria-pressed={algo==='mvdr' && n===8 && thetaSDeg===0 && steerErrorDeg===0 && interferers.length===1 && interferers[0].thetaDeg===d && interferers[0].inrDb===20}
          onClick={()=>{
          setN(8); setThetaSDeg(0); setAlgo('mvdr'); setDiagLoading(0); setSteerErrorDeg(0);
          setInterferers([{thetaDeg:d,inrDb:20}]);
        }}>{d===0?'与信号同向':d+'° 干扰'}</button>)}
        <output>{algo==='lms'||algo==='nlms' ? '下列是对照算法，训练判据见下方。' : '相同来波条件下比较两种权值。'}　常规 {result.sinrConv.toFixed(2)} dB　MVDR {result.sinrMvdrExact.toFixed(2)} dB</output></div>
        {interferers.some(i=>i.thetaDeg===thetaSDeg) ? '同向信号的导向矢量相同。只靠这组空间权值，保留信号的同时也保留了干扰。' : '比较两条方向图在干扰来向上的响应，再换样本协方差，看看估计误差的影响。'}
      </div>

      <div className="e8-action" data-no-math="true">
        <strong>再给 1000 步训练时间，步长越小越好吗？</strong>
        <p>以下三次均恢复 8 元阵、目标 0°、单个 30° 干扰源（比噪声高 20 dB）和准确指向。使用同一批样本，只改 LMS 步长 μ。比较最后 200 步的平均 SINR。</p>
        <div className="e8-row">
          {[-5, -3.5, -2.35].map(step => <button type="button" key={step}
            aria-pressed={referenceScene && algo === 'lms' && Math.abs(logMu - step) < 1e-6}
            onClick={() => trainAt(step)}>μ = {(10 ** step).toExponential(2)}</button>)}
        </div>
        <output aria-live="polite">{algo !== 'lms' ? '选一档步长开始，训练目标为 5.8 dB。'
          : !referenceScene ? '场景已变。选上方任一档可恢复对照条件。'
          : result.lmsRes.diverged ? '训练发散。减小步长，再看平均值。'
          : <>LMS 末次权值 {result.sinrActive.toFixed(2)} dB，验收看最后 200 步均值 {result.lmsRes.windowAvgSinrDb.toFixed(2)} dB。{result.lmsRes.windowAvgSinrDb >= 5.8
            ? '这一档达到目标。把步长调得更小，检查有限步数内的收敛速度。'
            : '未达到目标。对照训练曲线，看末段还在爬升，还是已经大幅波动。'}</>}</output>
      </div>

      {/* Algorithm & Array Size Bar */}
      <div className="sb-ctrl" style={{ display: 'flex', flexWrap: 'wrap', gap: 10, alignItems: 'center' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 5 }}>
          <span style={{ fontSize: 12, color: 'var(--c-ink2)' }}>阵元 N</span>
          {[4, 6, 8, 12].map((v) => (
            <button
              key={v}
              type="button"
              className={`ibtn sm${n === v ? ' on' : ''}`}
              onClick={() => setN(v)}
            >
              {v}
            </button>
          ))}
        </div>

        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 5 }}>
          {ALGO_OPTIONS.map((opt) => (
            <button
              key={opt.id}
              type="button"
              className={`ibtn sm${algo === opt.id ? ' on' : ''}`}
              onClick={() => setAlgo(opt.id)}
            >
              {opt.label}
            </button>
          ))}
        </div>

        <button type="button" className="ibtn sm" onClick={addInterferer} disabled={interferers.length >= 8}>
          <Plus size={12} />
          添加干扰 ({interferers.length}/8)
        </button>

        <button
          type="button"
          className="ibtn sm"
          style={{ borderColor: 'var(--c-warn)', color: 'var(--c-warn)' }}
          onClick={setOverloadDemo}
        >
          <AlertTriangle size={12} />
          放满 8 个干扰 (M4)
        </button>
      </div>

      {/* Sliders Row */}
      <div
        className="sb-ctrl"
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(205px, 1fr))',
          gap: 14,
          borderTop: 'none',
          paddingTop: 0,
        }}
      >
        <label className="ctrl-item">
          <div className="ctrl-top" data-no-math="true">
            <span>期望信号方向 θₛ</span>
            <span className="num">{thetaSDeg}°</span>
          </div>
          <input
            type="range"
            min={-60}
            max={60}
            step={2}
            value={thetaSDeg}
            onChange={(e) => setThetaSDeg(Number(e.target.value))}
          />
        </label>

        {interferers[0] && (
          <label className="ctrl-item">
            <div className="ctrl-top" data-no-math="true">
              <span>主干扰 #1 角度 / 强度 INR</span>
              <span className="num">
                {interferers[0].thetaDeg}° · {interferers[0].inrDb} dB
              </span>
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
              <input
                type="range"
                min={-75}
                max={75}
                step={1}
                value={interferers[0].thetaDeg}
                onChange={(e) => {
                  const val = Number(e.target.value);
                  setInterferers((prev) => prev.map((it, idx) => (idx === 0 ? { ...it, thetaDeg: val } : it)));
                }}
              />
              <input
                type="range"
                min={0}
                max={40}
                step={2}
                value={interferers[0].inrDb}
                onChange={(e) => {
                  const val = Number(e.target.value);
                  setInterferers((prev) => prev.map((it) => ({ ...it, inrDb: val })));
                }}
              />
            </div>
          </label>
        )}

        <label className="ctrl-item">
          <div className="ctrl-top" data-no-math="true">
            <span>LMS 步长 μ（2/λ_max = {result.eig.muMaxTheory.toExponential(1)}）</span>
            <span className="num" style={{ color: mu > result.eig.muMaxTheory ? 'var(--c-warn)' : 'var(--c-ink)' }}>
              {mu.toExponential(2)}
            </span>
          </div>
          <div style={{ position: 'relative' }}>
            <input
              type="range"
              min={-5}
              max={-2.301}
              step={0.05}
              value={logMu}
              onChange={(e) => setLogMu(Number(e.target.value))}
              style={{ width: '100%' }}
            />
            {/* Safe & Theoretical stability markers */}
            <div
              title={`工程安全上限 2/(3 tr R) = ${result.eig.muMaxSafe.toExponential(2)}`}
              style={{
                position: 'absolute',
                top: -2,
                bottom: -2,
                left: `${Math.min(98, Math.max(2, muToX(result.eig.muMaxSafe)))}%`,
                width: 2,
                background: 'var(--c-ok)',
                pointerEvents: 'none',
              }}
            />
            <div
              title={`理论稳定上限 2/λ_max = ${result.eig.muMaxTheory.toExponential(2)}`}
              style={{
                position: 'absolute',
                top: -2,
                bottom: -2,
                left: `${Math.min(98, Math.max(2, muToX(result.eig.muMaxTheory)))}%`,
                width: 2,
                background: 'var(--c-warn)',
                pointerEvents: 'none',
              }}
            />
          </div>
        </label>

        <label className="ctrl-item">
          <div className="ctrl-top" data-no-math="true">
            <span>指向失配 / 对角加载 δ</span>
            <span className="num">
              {steerErrorDeg > 0 ? `+${steerErrorDeg}°` : `${steerErrorDeg}°`} · δ={diagLoading}
            </span>
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
            <input
              type="range"
              min={-5}
              max={5}
              step={0.5}
              value={steerErrorDeg}
              onChange={(e) => setSteerErrorDeg(Number(e.target.value))}
            />
            <input
              type="range"
              min={0}
              max={20}
              step={1}
              value={diagLoading}
              onChange={(e) => setDiagLoading(Number(e.target.value))}
            />
          </div>
        </label>
      </div>

      {/* Main Plots */}
      <div className="sb-b">
        {/* Interferer chips & overload banner */}
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, alignItems: 'center', marginBottom: 10 }}>
          <span style={{ fontSize: 11.5, color: 'var(--c-ink3)' }}>场景干扰源：</span>
          {interferers.map((it, idx) => (
            <span
              key={`${idx}-${it.thetaDeg}`}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 5,
                padding: '2px 8px',
                borderRadius: 6,
                background: 'color-mix(in srgb, var(--c-warn) 10%, var(--c-panel))',
                border: '1px solid color-mix(in srgb, var(--c-warn) 35%, var(--c-rule))',
                fontSize: 11,
                color: 'var(--c-warn)',
              }}
              className="num"
            >
              干扰{idx + 1}: {it.thetaDeg}° ({it.inrDb} dB)
              {interferers.length > 1 && (
                <button
                  type="button"
                  aria-label={`移除干扰 ${idx + 1}`}
                  onClick={() => setInterferers((prev) => prev.filter((_, i) => i !== idx))}
                  style={{ border: 'none', background: 'none', color: 'inherit', cursor: 'pointer', padding: 0, display: 'inline-flex' }}
                >
                  <Trash2 size={11} />
                </button>
              )}
            </span>
          ))}
          {result.overloaded && (
            <span style={{ fontSize: 11.5, fontWeight: 600, color: 'var(--c-warn)' }}>
              自由度耗尽：{n} 元阵最多布 {n - 1} 个零点，干扰数 {interferers.length} ≥ N，输出 SINR 崩塌！
            </span>
          )}
        </div>

        {/* Main Pattern Plot */}
        <div style={{ background: 'var(--c-bg2)', border: '1px solid var(--c-rule)', borderRadius: 10, padding: 12 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
            <span style={{ fontSize: 12.5, fontWeight: 600, color: 'var(--c-ink)' }}>
              阵列方向响应 |wᴴ a(θ)|（dB）— 虚线：常规阵 · 实线：{ALGO_OPTIONS.find((o) => o.id === algo)?.label}
            </span>
            <span className="num" style={{ fontSize: 11.5, color: result.lmsRes.diverged && (algo === 'lms' || algo === 'nlms') ? 'var(--c-warn)' : 'var(--c-beam)' }}>
              {(algo === 'lms' || algo === 'nlms') && result.lmsRes.diverged
                ? `LMS 在第 ${result.lmsRes.divergedAt} 步发散！`
                : `${ALGO_OPTIONS.find(o=>o.id===algo)?.label} ${algo==='lms'||algo==='nlms'?'末次权值':'输出'} SINR = ${result.sinrActive.toFixed(2)} dB`}
            </span>
          </div>

          <svg viewBox="0 0 640 205" style={{ width: '100%', height: 'auto', display: 'block' }}>
            {(() => {
              const xOf = (deg: number) => 42 + ((deg + 90) / 180) * 580;
              const yOf = (db: number) => 16 + ((5 - Math.max(-100, Math.min(5, db))) / 105) * 164;
              const convPath = ANGLES.map((deg, i) => `${i === 0 ? 'M' : 'L'}${xOf(deg).toFixed(1)},${yOf(result.patConv[i]).toFixed(1)}`).join(' ');
              const actPath = ANGLES.map((deg, i) => `${i === 0 ? 'M' : 'L'}${xOf(deg).toFixed(1)},${yOf(result.patActive[i]).toFixed(1)}`).join(' ');
              return (
                <>
                  {[0, -20, -40, -60, -80, -100].map((db) => (
                    <g key={db}>
                      <line x1="42" y1={yOf(db)} x2="622" y2={yOf(db)} stroke="var(--c-rule)" strokeWidth="0.8" />
                      <text x="36" y={yOf(db) + 3} textAnchor="end" fontSize="9.5" fill="var(--c-ink3)" fontFamily="var(--font-mono)">
                        {db}
                      </text>
                    </g>
                  ))}
                  {[-90, -60, -30, 0, 30, 60, 90].map((deg) => (
                    <text key={deg} x={xOf(deg)} y="196" textAnchor="middle" fontSize="9.5" fill="var(--c-ink3)" fontFamily="var(--font-mono)">
                      {deg}°
                    </text>
                  ))}

                  {/* Desired direction vertical marker */}
                  <line x1={xOf(thetaSDeg)} y1="16" x2={xOf(thetaSDeg)} y2="180" stroke="var(--c-ok)" strokeWidth="1.4" strokeDasharray="3 3" />
                  <text x={xOf(thetaSDeg) + 4} y="26" fontSize="9.5" fill="var(--c-ok)" fontFamily="var(--font-mono)">
                    期望 {thetaSDeg}°
                  </text>

                  {/* Interferer vertical lines */}
                  {interferers.map((it, idx) => (
                    <g key={`iv-${idx}`}>
                      <line x1={xOf(it.thetaDeg)} y1="16" x2={xOf(it.thetaDeg)} y2="180" stroke="var(--c-warn)" strokeWidth="1.2" strokeDasharray="3 2" />
                      {idx < 3 && (
                        <text x={xOf(it.thetaDeg) + 3} y={38 + idx * 11} fontSize="9" fill="var(--c-warn)" fontFamily="var(--font-mono)">
                          干扰 {it.thetaDeg}°
                        </text>
                      )}
                    </g>
                  ))}

                  <path d={convPath} fill="none" stroke="var(--c-ink3)" strokeWidth="1.3" strokeDasharray="4 3" opacity="0.7" />
                  <path d={actPath} fill="none" stroke="var(--c-beam)" strokeWidth="2.2" />
                </>
              );
            })()}
          </svg>
        </div>

        {/* Bottom 2-panel LMS diagnostic: Learning Curve + Weight Trajectory */}
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))',
            gap: 12,
            marginTop: 12,
          }}
        >
          {/* Learning curve */}
          <div style={{ background: 'var(--c-bg2)', border: '1px solid var(--c-rule)', borderRadius: 10, padding: 12 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 4 }}>
              <span style={{ fontSize: 12, fontWeight: 600, color: 'var(--c-ink)' }}>
                LMS 200 点滑窗输出 SINR 收敛曲线
              </span>
              <span className="num" style={{ fontSize: 11, color: result.lmsRes.diverged ? 'var(--c-warn)' : 'var(--c-ink3)' }}>
                {result.lmsRes.diverged
                  ? '发散 (μ > 2/λ_max)'
                  : `最后 200 步均 ${result.lmsRes.windowAvgSinrDb.toFixed(2)} dB`}
              </span>
            </div>
            <svg viewBox="0 0 320 120" style={{ width: '100%', height: 'auto', display: 'block' }}>
              {(() => {
                const xOf = (i: number) => 36 + (i / 999) * 272;
                const yOf = (db: number) => 100 - ((Math.max(-20, Math.min(14, db)) + 20) / 34) * 86;
                const pts: string[] = [];
                for (let i = 0; i < 1000; i += 8) {
                  pts.push(`${xOf(i).toFixed(1)},${yOf(result.lmsRes.slidingSinrDb[i]).toFixed(1)}`);
                }
                return (
                  <>
                    {[-20, -10, 0, 10].map((db) => (
                      <g key={db}>
                        <line x1="36" y1={yOf(db)} x2="308" y2={yOf(db)} stroke="var(--c-rule)" strokeWidth="0.7" />
                        <text x="32" y={yOf(db) + 3} textAnchor="end" fontSize="9" fill="var(--c-ink3)" fontFamily="var(--font-mono)">
                          {db}
                        </text>
                      </g>
                    ))}
                    {/* MVDR ideal ceiling */}
                    <line
                      x1="36"
                      y1={yOf(result.sinrMvdrExact)}
                      x2="308"
                      y2={yOf(result.sinrMvdrExact)}
                      stroke="var(--c-ok)"
                      strokeWidth="1.2"
                      strokeDasharray="4 3"
                    />
                    <text x="306" y={yOf(result.sinrMvdrExact) - 3} textAnchor="end" fontSize="8.5" fill="var(--c-ok)" fontFamily="var(--font-mono)">
                      MVDR 上限 {result.sinrMvdrExact.toFixed(1)} dB
                    </text>
                    <polyline
                      fill="none"
                      stroke={result.lmsRes.diverged ? 'var(--c-warn)' : 'var(--c-beam)'}
                      strokeWidth="2"
                      points={pts.join(' ')}
                    />
                  </>
                );
              })()}
            </svg>
          </div>

          {/* Complex weight trajectory + Eigenvalue Spread */}
          <div style={{ background: 'var(--c-bg2)', border: '1px solid var(--c-rule)', borderRadius: 10, padding: 12 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 4 }}>
              <span style={{ fontSize: 12, fontWeight: 600, color: 'var(--c-ink)' }}>
                权值复平面轨迹 w₀(n) 与特征值分散
              </span>
              <span className="num" style={{ fontSize: 11, color: 'var(--c-ink3)' }}>
                λ_max / λ_min = {result.eig.spread.toFixed(0)}
              </span>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
              <svg viewBox="0 0 130 112" style={{ width: 126, height: 'auto', flexShrink: 0 }}>
                <line x1="10" y1="56" x2="120" y2="56" stroke="var(--c-rule)" strokeWidth="0.9" />
                <line x1="65" y1="8" x2="65" y2="104" stroke="var(--c-rule)" strokeWidth="0.9" />
                {(() => {
                  const traj = result.lmsRes.w0Trajectory;
                  let maxAbs = 0.25;
                  for (const [re, im] of traj) {
                    if (Number.isFinite(re) && Number.isFinite(im)) {
                      maxAbs = Math.max(maxAbs, Math.abs(re), Math.abs(im));
                    }
                  }
                  const scale = 44 / Math.min(maxAbs, 50);
                  const pts = traj
                    .filter(([re, im]) => Number.isFinite(re) && Number.isFinite(im) && Math.abs(re) < 100)
                    .map(([re, im]) => `${(65 + re * scale).toFixed(1)},${(56 - im * scale).toFixed(1)}`)
                    .join(' ');
                  return (
                    <>
                      <polyline fill="none" stroke="var(--c-phase)" strokeWidth="1.6" points={pts} />
                      <circle cx="65" cy="56" r="2.5" fill="var(--c-ink3)" />
                    </>
                  );
                })()}
              </svg>
              <div style={{ flex: 1, fontSize: 12, lineHeight: '20px', color: 'var(--c-ink2)' }}>
                <div className="num">
                  <strong>λ_max</strong> = {result.eig.lambdaMax.toFixed(1)} · <strong>tr R</strong> = {result.eig.traceR.toFixed(1)}
                </div>
                <div className="num" style={{ color: 'var(--c-ok)' }}>
                  安全步长 2/(3 tr R) = {result.eig.muMaxSafe.toExponential(2)}
                </div>
                <div className="num" style={{ color: 'var(--c-warn)' }}>
                  理论上限 2/λ_max = {result.eig.muMaxTheory.toExponential(2)}
                </div>
                <div style={{ fontSize: 11, color: 'var(--c-ink3)', marginTop: 4 }}>
                  主干扰越强，λ_max 越大，把步长压得越细，弱方向收敛就越慢。
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Summary Readouts */}
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))',
            gap: 10,
            marginTop: 12,
          }}
        >
          <div className="ro">
            <div className="ro-k">常规阵 SINR</div>
            <div className="ro-v num" style={{ color: result.sinrConv < 0 ? 'var(--c-warn)' : 'var(--c-ink)' }}>
              {result.sinrConv.toFixed(2)} dB
            </div>
          </div>
          <div className="ro">
            <div className="ro-k">当前算法 SINR</div>
            <div className="ro-v num" style={{ color: 'var(--c-beam)' }}>
              {result.sinrActive > -100 ? `${result.sinrActive.toFixed(2)} dB` : '已发散'}
            </div>
          </div>
          <div className="ro">
            <div className="ro-k">相对常规阵改善</div>
            <div className="ro-v num" style={{ color: 'var(--c-ok)' }}>
              {result.sinrActive > -100 ? `${(result.sinrActive - result.sinrConv >= 0 ? '+' : '')}${(result.sinrActive - result.sinrConv).toFixed(2)} dB` : '—'}
            </div>
          </div>
          <div className="ro">
            <div className="ro-k">干扰 #1 零点深度</div>
            <div className="ro-v num">
              {interferers[0] ? `${result.nullDepthDb.toFixed(1)} dB` : '—'}
            </div>
          </div>
        </div>
      </div>
    </div>
      </MathProse>
  );
}
