import { useEffect, useMemo, useRef, useState } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import {
  cascadeMatchNetwork,
  computeImpedanceBandwidth,
  gammaMagFromVswr,
  impedanceFromGamma,
  parallelRlcImpedance,
  reflectionFromImpedance,
  rlcAnalyticFbw,
  seriesRlcImpedance,
  type Impedance,
  type MatchElement,
} from '../../kernel/metrics/index.ts';
import { KernelPeek } from '../KernelPeek.tsx';
import { MathProse } from '../RichText.tsx';
import { HardwareSpecimenStrip } from '../HardwareSpecimenStrip.tsx';
import { SANDBOX_HARDWARE } from '../../data/hardwareRealismCatalog.ts';

type LoadModel = 'fixed' | 'series_rlc' | 'parallel_rlc' | 'dummy50';

interface SmithS11Props {
  externalPreset?: Record<string, unknown> | null;
}

export function SmithS11({ externalPreset }: SmithS11Props) {
  const [loadModel, setLoadModel] = useState<LoadModel>('fixed');
  const [z0, setZ0] = useState(50);
  const [f0Ghz, setF0Ghz] = useState(2.45);
  const [fixedR, setFixedR] = useState(73.08);
  const [fixedX, setFixedX] = useState(42.52);
  const [rlcR, setRlcR] = useState(50);
  const [rlcQ, setRlcQ] = useState(10);
  const [vswrLimit, setVswrLimit] = useState(2);
  const [showAdmittance, setShowAdmittance] = useState(false);
  const [elements, setElements] = useState<MatchElement[]>([]);

  const svgRef = useRef<SVGSVGElement | null>(null);
  const draggingRef = useRef(false);

  useEffect(() => {
    if (!externalPreset) return;
    if (typeof externalPreset.mode === 'string') {
      setLoadModel(externalPreset.mode as LoadModel);
      setZ0(50);
      setF0Ghz(2.45);
      setElements([]);
      setVswrLimit(2);
    }
    if (typeof externalPreset.r === 'number') {
      setFixedR(externalPreset.r);
      setRlcR(externalPreset.r);
    }
    if (typeof externalPreset.x === 'number') setFixedX(externalPreset.x);
    if (typeof externalPreset.q === 'number') setRlcQ(externalPreset.q);
    if (Array.isArray(externalPreset.elements)) setElements(externalPreset.elements as MatchElement[]);
  }, [externalPreset]);

  const f0Hz = f0Ghz * 1e9;

  const evalLoadAt = (fHz: number): Impedance => {
    if (loadModel === 'dummy50') return { r: 50, x: 0 };
    if (loadModel === 'fixed') return { r: fixedR, x: fixedX };
    if (loadModel === 'series_rlc') return seriesRlcImpedance(fHz, f0Hz, rlcR, rlcQ);
    return parallelRlcImpedance(fHz, f0Hz, rlcR, rlcQ);
  };

  const evalInputAt = (fHz: number): Impedance => cascadeMatchNetwork(evalLoadAt(fHz), elements, fHz);

  const centerZ = useMemo(() => evalInputAt(f0Hz), [loadModel, z0, f0Hz, fixedR, fixedX, rlcR, rlcQ, elements]);
  const centerRef = useMemo(() => reflectionFromImpedance(centerZ, z0), [centerZ, z0]);

  const bw = useMemo(
    () => computeImpedanceBandwidth(evalInputAt, f0Hz, vswrLimit, z0, 0.3),
    [loadModel, z0, f0Hz, fixedR, fixedX, rlcR, rlcQ, elements, vswrLimit],
  );

  // Sweep trajectory (±30% around f0)
  const sweep = useMemo(() => {
    const pts: { fGhz: number; gRe: number; gIm: number; s11Db: number }[] = [];
    const n = 120;
    for (let i = 0; i <= n; i++) {
      const frac = -0.3 + (0.6 * i) / n;
      const fHz = f0Hz * (1 + frac);
      const r = reflectionFromImpedance(evalInputAt(fHz), z0);
      const s11Db = r.gammaMag > 1e-6 ? Math.max(-40, 20 * Math.log10(r.gammaMag)) : -40;
      pts.push({ fGhz: fHz / 1e9, gRe: r.gammaRe, gIm: r.gammaIm, s11Db });
    }
    return pts;
  }, [loadModel, z0, f0Hz, fixedR, fixedX, rlcR, rlcQ, elements]);

  // Interactive drag on Smith chart (sets fixed load impedance via Z = Z0*(1+G)/(1-G))
  const updateFromPointer = (clientX: number, clientY: number) => {
    const svg = svgRef.current;
    if (!svg) return;
    const rect = svg.getBoundingClientRect();
    const gRe = ((clientX - rect.left) / rect.width - 0.5) * 2.24;
    const gIm = -(((clientY - rect.top) / rect.height - 0.5) * 2.24);
    const mag = Math.hypot(gRe, gIm);
    const scale = mag > 0.96 ? 0.96 / mag : 1;
    const zNew = impedanceFromGamma(gRe * scale, gIm * scale, z0);
    setLoadModel('fixed');
    setElements([]);
    setFixedR(Math.max(0.5, Number(zNew.r.toFixed(2))));
    setFixedX(Number(zNew.x.toFixed(2)));
  };

  const vswrRadius = gammaMagFromVswr(vswrLimit);
  const s11LimitDb = 20 * Math.log10(vswrRadius);
  const analyticFbwPct = rlcAnalyticFbw(rlcQ, vswrLimit) * 100;
  const textbook = loadModel === 'series_rlc' && z0 === 50 && rlcR === 50 &&
    f0Ghz === 2.45 && vswrLimit === 2 && !elements.length;
  const setBandTrial = (q: number) => {
    setLoadModel('series_rlc'); setZ0(50); setRlcR(50); setRlcQ(q);
    setF0Ghz(2.45); setVswrLimit(2); setElements([]);
  };

  return (
    <MathProse>
    <div className="sbx" id="sbx-S5" data-testid="s5-smith-s11">
      <div className="sbx-h">
        <span className="sb-id">S5</span>
        <span className="sbx-t">从史密斯圆图到阻抗带宽</span>
        <span style={{ flex: 1 }} />
        <button type="button" className="ibtn sm" onClick={() => {
          setBandTrial(10); setLoadModel('fixed'); setFixedR(73.08); setFixedX(42.52); setShowAdmittance(false);
        }}>恢复初始阻抗</button>
        <button
          type="button"
          className="ibtn sm"
          onClick={() => {
            setLoadModel('fixed');
            setZ0(50);
            setF0Ghz(2.45);
            setFixedR(25);
            setFixedX(25);
            setElements([{ topology: 'shunt', kind: 'C', value: 1.3 }]);
          }}
        >
          匹配实验：25+j25 Ω + 并联 1.30 pF
        </button>
        <button
          type="button"
          className="ibtn sm"
          onClick={() => {
            setLoadModel('dummy50');
            setZ0(50);
            setElements([]);
          }}
        >
          50 Ω 假负载 (M5)
        </button>
      </div>

      <div className="m3-start" data-no-math="true">
        <span>载入 2.45 GHz 串联谐振电路。负载电阻和馈线阻抗都为 50 Ω，去掉匹配元件，取驻波比上限 2。</span>
        <div className="gauge-choices">
          {[10, 20, 17, 18].map(q => <button key={q} type="button" className="ibtn sm"
            aria-pressed={textbook && rlcQ === q} onClick={() => setBandTrial(q)}>Q = {q}</button>)}
        </div>
        {textbook && bw.fLowHz !== null && bw.fHighHz !== null && <output>
          带宽 {(bw.bwHz/1e6).toFixed(1)} MHz。合格频段 {(bw.fLowHz / 1e9).toFixed(3)} 至 {(bw.fHighHz / 1e9).toFixed(3)} GHz，
          {bw.fLowHz <= 2.40e9 && bw.fHighHz >= 2.50e9 ? '能覆盖' : '未能覆盖'} 2.40 至 2.50 GHz。
            两端的驻波比分别为 {reflectionFromImpedance(evalInputAt(2.40e9), z0).vswr.toFixed(3)} 和 {reflectionFromImpedance(evalInputAt(2.50e9), z0).vswr.toFixed(3)}。
        </output>}
      </div>
      <HardwareSpecimenStrip
        specimen={SANDBOX_HARDWARE.SmithS11}
        variant="sandbox"
        liveStatus={`参考阻抗 Z₀ = ${z0} Ω · 验收门限 VSWR ≤ ${vswrLimit} (|S₁₁| ≤ ${s11LimitDb.toFixed(1)} dB) · 匹配级数 ${elements.length}`}
      />

      {/* Controls */}
      <div className="sbx-c" style={{ display: 'grid', gap: 10 }}>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, alignItems: 'center' }}>
          <div className="seg" role="group" aria-label="负载模型">
            {[
              ['fixed', '固定复阻抗（可拖拽）'],
              ['series_rlc', '串联谐振 RLC'],
              ['parallel_rlc', '并联谐振 RLC'],
              ['dummy50', '50 Ω 假负载'],
            ].map(([k, l]) => (
              <button key={k} type="button" aria-pressed={loadModel === k} onClick={() => setLoadModel(k as LoadModel)}>
                {l}
              </button>
            ))}
          </div>

          <div className="seg" role="group" aria-label="参考阻抗 Z0">
            {[50, 75].map((z) => (
              <button key={z} type="button" aria-pressed={z0 === z} onClick={() => setZ0(z)}>
                Z₀ = {z} Ω
              </button>
            ))}
          </div>

          <div className="seg" role="group" aria-label="VSWR 验收线">
            {[1.5, 2, 3].map((s) => (
              <button key={s} type="button" aria-pressed={vswrLimit === s} onClick={() => setVswrLimit(s)}>
                VSWR ≤ {s}
              </button>
            ))}
          </div>

          <label className="chk" style={{ fontSize: 12 }}>
            <input type="checkbox" checked={showAdmittance} onChange={(e) => setShowAdmittance(e.target.checked)} />
            叠加导纳网格 (Y)
          </label>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(195px, 1fr))', gap: 12 }}>
          {loadModel === 'fixed' && (
            <>
              <label className="sl" data-tok="reactive">
                <span className="lb">
                  <span>电阻 R_A</span>
                  <b className="num">{fixedR.toFixed(1)} Ω</b>
                </span>
                <input type="range" min={2} max={250} step={0.5} value={Math.min(250, fixedR)} onChange={(e) => setFixedR(Number(e.target.value))} />
              </label>
              <label className="sl" data-tok="reactive">
                <span className="lb">
                  <span>电抗 X_A</span>
                  <b className="num">{fixedX >= 0 ? `+${fixedX.toFixed(1)}` : fixedX.toFixed(1)} Ω</b>
                </span>
                <input type="range" min={-200} max={200} step={0.5} value={Math.max(-200, Math.min(200, fixedX))} onChange={(e) => setFixedX(Number(e.target.value))} />
              </label>
            </>
          )}
          {(loadModel === 'series_rlc' || loadModel === 'parallel_rlc') && (
            <>
              <label className="sl" data-tok="reactive">
                <span className="lb">
                  <span>谐振电阻 R</span>
                  <b className="num">{rlcR} Ω</b>
                </span>
                <input type="range" min={10} max={150} step={1} value={rlcR} onChange={(e) => setRlcR(Number(e.target.value))} />
              </label>
              <label className="sl" data-tok="phase">
                <span className="lb">
                  <span>品质因数 Q</span>
                  <b className="num">Q = {rlcQ}</b>
                </span>
                <input type="range" min={2} max={80} step={1} value={rlcQ} onChange={(e) => setRlcQ(Number(e.target.value))} />
              </label>
            </>
          )}
          <label className="sl" data-tok="geom">
            <span className="lb">
              <span>中心频率 f₀</span>
              <b className="num">{f0Ghz.toFixed(2)} GHz</b>
            </span>
            <input type="range" min={0.5} max={10} step={0.05} value={f0Ghz} onChange={(e) => setF0Ghz(Number(e.target.value))} />
          </label>
        </div>

        {/* Matching elements bar (up to 2 lossless L/C elements) */}
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, alignItems: 'center', paddingTop: 4 }}>
          <span style={{ fontSize: 12, color: 'var(--c-ink2)' }}>匹配网络（从负载向源级联，≤ 2 元件）：</span>
          {elements.length < 2 && (
            <button
              type="button"
              className="ibtn sm"
              onClick={() => setElements((p) => [...p, { topology: 'shunt', kind: 'C', value: 1.3 }])}
            >
              <Plus size={12} /> 添加匹配元件
            </button>
          )}
          {elements.map((el, idx) => (
            <div
              key={idx}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 6,
                padding: '4px 8px',
                background: 'var(--c-panel)',
                border: '1px solid var(--c-rule2)',
                borderRadius: 6,
                fontSize: 12,
              }}
            >
              <select
                aria-label={`匹配元件 ${idx + 1} 拓扑`}
                value={el.topology}
                onChange={(e) =>
                  setElements((prev) =>
                    prev.map((it, i) => (i === idx ? { ...it, topology: e.target.value as 'series' | 'shunt' } : it)),
                  )
                }
                style={{ border: '1px solid var(--c-rule)', borderRadius: 4, fontSize: 11.5, background: 'var(--c-sunk)' }}
              >
                <option value="series">串联</option>
                <option value="shunt">并联</option>
              </select>
              <select
                aria-label={`匹配元件 ${idx + 1} 类型`}
                value={el.kind}
                onChange={(e) =>
                  setElements((prev) =>
                    prev.map((it, i) => (i === idx ? { ...it, kind: e.target.value as 'L' | 'C' } : it)),
                  )
                }
                style={{ border: '1px solid var(--c-rule)', borderRadius: 4, fontSize: 11.5, background: 'var(--c-sunk)' }}
              >
                <option value="C">电容 C (pF)</option>
                <option value="L">电感 L (nH)</option>
              </select>
              <input
                type="range"
                min={0.1}
                max={el.kind === 'C' ? 12 : 25}
                step={0.05}
                value={el.value}
                onChange={(e) =>
                  setElements((prev) =>
                    prev.map((it, i) => (i === idx ? { ...it, value: Number(e.target.value) } : it)),
                  )
                }
                style={{ width: 84 }}
              />
              <span className="num" style={{ minWidth: 54 }}>
                {el.value.toFixed(2)} {el.kind === 'C' ? 'pF' : 'nH'}
              </span>
              <button
                type="button"
                aria-label={`移除匹配元件 ${idx + 1}`}
                className="ibtn sm ghost"
                style={{ padding: '2px 4px' }}
                onClick={() => setElements((prev) => prev.filter((_, i) => i !== idx))}
              >
                <Trash2 size={12} />
              </button>
            </div>
          ))}
        </div>
      </div>

      {/* Main split: Left Smith Chart + Right |S11| & 4-meter readout */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 330px), 1fr))',
          gap: 1,
          background: 'var(--c-rule)',
        }}
      >
        {/* Left: Interactive SVG Smith Chart */}
        <div style={{ background: 'var(--c-panel)', padding: 12, display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
          <svg
            ref={svgRef}
            viewBox="-1.12 -1.12 2.24 2.24"
            width="100%"
            style={{ maxWidth: 340, cursor: 'crosshair', touchAction: 'none' }}
            onPointerDown={(e) => {
              e.currentTarget.setPointerCapture(e.pointerId);
              draggingRef.current = true;
              updateFromPointer(e.clientX, e.clientY);
            }}
            onPointerMove={(e) => {
              if (!draggingRef.current) return;
              updateFromPointer(e.clientX, e.clientY);
            }}
            onPointerUp={() => {
              draggingRef.current = false;
            }}
          >
            <defs>
              <clipPath id="smith-unit-clip">
                <circle cx={0} cy={0} r={1} />
              </clipPath>
            </defs>

            {/* Outer unit circle */}
            <circle cx={0} cy={0} r={1} fill="var(--c-sunk)" stroke="var(--c-ink3)" strokeWidth={0.012} />

            {/* Impedance constant-r circles & constant-x arcs */}
            <g clipPath="url(#smith-unit-clip)" stroke="var(--c-rule2)" strokeWidth={0.007} fill="none">
              {[0.2, 0.5, 1, 2, 5].map((r) => (
                <circle key={`r${r}`} cx={r / (1 + r)} cy={0} r={1 / (1 + r)} stroke={r === 1 ? 'var(--c-ink3)' : 'var(--c-rule2)'} strokeWidth={r === 1 ? 0.01 : 0.007} />
              ))}
              {[0.2, 0.5, 1, 2, 5].map((x) => (
                <g key={`x${x}`}>
                  <circle cx={1} cy={-1 / x} r={1 / x} />
                  <circle cx={1} cy={1 / x} r={1 / x} />
                </g>
              ))}
              <line x1={-1} y1={0} x2={1} y2={0} stroke="var(--c-ink3)" strokeWidth={0.008} />
            </g>

            {/* Optional Admittance grid (rotated 180 deg) */}
            {showAdmittance && (
              <g clipPath="url(#smith-unit-clip)" stroke="var(--c-phase)" opacity={0.28} strokeWidth={0.007} fill="none">
                {[0.5, 1, 2].map((g) => (
                  <circle key={`g${g}`} cx={-g / (1 + g)} cy={0} r={1 / (1 + g)} />
                ))}
                {[0.5, 1, 2].map((b) => (
                  <g key={`b${b}`}>
                    <circle cx={-1} cy={-1 / b} r={1 / b} />
                    <circle cx={-1} cy={1 / b} r={1 / b} />
                  </g>
                ))}
              </g>
            )}

            {/* VSWR Acceptance Circle (6% beam fill + dashed stroke, Spec §4) */}
            <circle
              cx={0}
              cy={0}
              r={vswrRadius}
              fill="color-mix(in srgb, var(--c-beam) 8%, transparent)"
              stroke="var(--c-beam)"
              strokeDasharray="0.03 0.02"
              strokeWidth={0.012}
            />

            {/* Frequency sweep trajectory */}
            <polyline
              points={sweep.map((p) => `${p.gRe.toFixed(4)},${(-p.gIm).toFixed(4)}`).join(' ')}
              fill="none"
              stroke="var(--c-reactive)"
              strokeWidth={0.022}
            />

            {/* Center frequency f0 point */}
            <circle
              cx={centerRef.gammaRe}
              cy={-centerRef.gammaIm}
              r={0.042}
              fill={centerRef.vswr <= vswrLimit ? 'var(--c-ok)' : 'var(--c-warn)'}
              stroke="var(--c-panel)"
              strokeWidth={0.015}
            />

            {/* Cardinal labels */}
            <text x={-1.08} y={0.03} fontSize={0.075} fill="var(--c-ink3)" fontFamily="var(--f-mono)">0</text>
            <text x={1.03} y={0.03} fontSize={0.075} fill="var(--c-ink3)" fontFamily="var(--f-mono)">∞</text>
            <text x={-0.06} y={-1.03} fontSize={0.07} fill="var(--c-ink3)" fontFamily="var(--f-mono)">+j1</text>
            <text x={-0.06} y={1.08} fontSize={0.07} fill="var(--c-ink3)" fontFamily="var(--f-mono)">−j1</text>
          </svg>
          <div style={{ fontSize: 11.5, color: 'var(--c-ink3)', marginTop: 4 }}>
            虚线圆内的驻波比不超过 {vswrLimit}。在圆图内拖动会切换到固定负载并移除匹配元件。
          </div>
        </div>

        {/* Right: |S11| frequency sweep + 4-meter table */}
        <div style={{ background: 'var(--c-panel)', padding: 14, display: 'grid', gap: 12, alignContent: 'start' }}>
          {/* |S11| vs Frequency */}
          <div style={{ border: '1px solid var(--c-rule)', borderRadius: 6, padding: '8px 10px', background: 'var(--c-sunk)' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 11.5, marginBottom: 4 }}>
              <strong style={{ color: 'var(--c-ink)' }}>|S₁₁| (dB) 扫频曲线（±30%）</strong>
              <span className="num" style={{ color: 'var(--c-beam)' }}>
                合格线：{s11LimitDb.toFixed(2)} dB (VSWR {vswrLimit})
              </span>
            </div>
            <svg viewBox="0 0 420 148" width="100%" style={{ maxHeight: 152 }}>
              {[0, -10, -20, -30, -40].map((db) => {
                const y = 12 + (-db / 40) * 112;
                return (
                  <g key={db}>
                    <line x1={38} y1={y} x2={406} y2={y} stroke="var(--c-rule)" strokeWidth={0.8} />
                    <text x={34} y={y + 3} textAnchor="end" fontSize={9.5} fill="var(--c-ink3)" fontFamily="var(--f-mono)">
                      {db}
                    </text>
                  </g>
                );
              })}

              {/* Passband shaded region */}
              {bw.matchedAtCenter && bw.fLowHz !== null && bw.fHighHz !== null && (
                (() => {
                  const fMin = f0Hz * 0.7;
                  const fMax = f0Hz * 1.3;
                  const x1 = 38 + Math.max(0, (bw.fLowHz - fMin) / (fMax - fMin)) * 368;
                  const x2 = 38 + Math.min(1, (bw.fHighHz - fMin) / (fMax - fMin)) * 368;
                  return (
                    <rect x={x1} y={12} width={Math.max(2, x2 - x1)} height={112} fill="color-mix(in srgb, var(--c-ok) 12%, transparent)" />
                  );
                })()
              )}

              {/* Acceptance horizontal dashed line */}
              <line
                x1={38}
                y1={12 + (-s11LimitDb / 40) * 112}
                x2={406}
                y2={12 + (-s11LimitDb / 40) * 112}
                stroke="var(--c-beam)"
                strokeDasharray="4 3"
                strokeWidth={1.1}
              />

              {/* f0 vertical line */}
              <line x1={38 + 184} y1={12} x2={38 + 184} y2={124} stroke="var(--c-rule2)" strokeDasharray="2 2" />

              {/* S11 curve */}
              <polyline
                points={sweep
                  .map((p, i) => {
                    const x = 38 + (i / (sweep.length - 1)) * 368;
                    const y = 12 + (-p.s11Db / 40) * 112;
                    return `${x.toFixed(1)},${y.toFixed(1)}`;
                  })
                  .join(' ')}
                fill="none"
                stroke="var(--c-reactive)"
                strokeWidth={2.2}
              />

              {/* Freq labels */}
              <text x={38} y={140} fontSize={9.5} fill="var(--c-ink3)" fontFamily="var(--f-mono)">{(f0Ghz * 0.7).toFixed(2)} GHz</text>
              <text x={222} y={140} textAnchor="middle" fontSize={9.5} fill="var(--c-ink)" fontFamily="var(--f-mono)">f₀ = {f0Ghz.toFixed(2)} GHz</text>
              <text x={406} y={140} textAnchor="end" fontSize={9.5} fill="var(--c-ink3)" fontFamily="var(--f-mono)">{(f0Ghz * 1.3).toFixed(2)} GHz</text>
            </svg>
          </div>

          {/* 4-Meter synchronized readout */}
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
            <div style={{ padding: 9, background: 'var(--c-sunk)', borderRadius: 6 }}>
              <div style={{ fontSize: 11, color: 'var(--c-ink3)' }}>输入阻抗 Z_in (f₀)</div>
              <div className="num" style={{ fontSize: 14, fontWeight: 600 }}>
                {centerZ.r.toFixed(2)} {centerZ.x >= 0 ? '+' : '−'} j{Math.abs(centerZ.x).toFixed(2)} Ω
              </div>
              <div className="num" style={{ fontSize: 11, color: 'var(--c-ink2)' }}>
                Γ = {centerRef.gammaMag.toFixed(4)} ∠ {centerRef.gammaPhaseDeg.toFixed(1)}°
              </div>
            </div>
            <div style={{ padding: 9, background: 'var(--c-sunk)', borderRadius: 6 }}>
              <div style={{ fontSize: 11, color: 'var(--c-ink3)' }}>VSWR / 回波损耗 RL</div>
              <div className="num" style={{ fontSize: 14, fontWeight: 600, color: centerRef.vswr <= vswrLimit ? 'var(--c-ok)' : 'var(--c-warn)' }}>
                {Number.isFinite(centerRef.vswr) ? centerRef.vswr.toFixed(3) : '∞'} / {Number.isFinite(centerRef.returnLossDb) ? `${centerRef.returnLossDb.toFixed(2)} dB` : '∞ dB'}
              </div>
              <div className="num" style={{ fontSize: 11, color: 'var(--c-ink2)' }}>
                失配损耗：{Number.isFinite(centerRef.mismatchLossDb) ? `${centerRef.mismatchLossDb.toFixed(3)} dB` : '∞'} (反射 {(centerRef.reflectedFraction * 100).toFixed(1)}%)
              </div>
            </div>
            <div style={{ padding: 9, background: 'var(--c-sunk)', borderRadius: 6, gridColumn: '1 / -1', display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 6 }}>
              <div>
                <div style={{ fontSize: 11, color: 'var(--c-ink3)' }}>VSWR ≤ {vswrLimit} 阻抗带宽（含 f₀ 连续带）</div>
                <div className="num" style={{ fontSize: 14, fontWeight: 600, color: bw.matchedAtCenter ? 'var(--c-beam)' : 'var(--c-warn)' }}>
                  {bw.matchedAtCenter ? `${bw.fbwPct.toFixed(2)}%（${(bw.bwHz / 1e6).toFixed(1)} MHz）` : '中心频点未达标（0%）'}
                </div>
              </div>
              {(loadModel === 'series_rlc' || loadModel === 'parallel_rlc') && rlcR === z0 && elements.length === 0 && (
                <div style={{ textAlign: 'right' }}>
                  <div style={{ fontSize: 11, color: 'var(--c-ink3)' }}>解析式 (s−1)/(Q√s)</div>
                  <div className="num" style={{ fontSize: 13.5, color: 'var(--c-ok)' }}>
                    {analyticFbwPct.toFixed(2)}% ✓
                  </div>
                </div>
              )}
            </div>
          </div>

          {loadModel === 'dummy50' && (
            <div style={{ padding: '8px 10px', borderRadius: 6, border: '1px solid var(--c-warn)', fontSize: 12, color: 'var(--c-ink)' }}>
              <strong>50 Ω 屏蔽负载</strong>　{!elements.length && z0 === 50
                ? '驻波比为 1，反射为零。图中 −40 dB 是显示下限。'
                : '改了参考阻抗或加入匹配元件后，要从输入端重新读驻波比。'}负载接受的功率全变成热，辐射效率仍为零。
            </div>
          )}
        </div>
      </div>

      <KernelPeek
        modelName="metrics/match.ts"
        validity="圆图反演 Z = Z₀(1+Γ)/(1−Γ)；带宽为含 f₀ 的最大连续 VSWR ≤ s 频段（带内出现驼峰则提前截断）。"
        formulas={[
          'Γ = (Z − Z₀)/(Z + Z₀),  VSWR = (1+|Γ|)/(1−|Γ|)',
          'RL = −20 log₁₀|Γ|,  ML = −10 log₁₀(1−|Γ|²)',
          'FBW = (s−1) / (Q√s)',
        ]}
        metrics={[
          { label: '|Γ|', value: centerRef.gammaMag.toFixed(4) },
          { label: 'VSWR', value: Number.isFinite(centerRef.vswr) ? centerRef.vswr.toFixed(3) : '∞' },
          { label: 'FBW', value: `${bw.fbwPct.toFixed(2)}%` },
        ]}
      />
    </div>
      </MathProse>
  );
}
