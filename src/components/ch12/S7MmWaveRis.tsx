import { useMemo, useState } from 'react';
import { ArrowDownToLine, AlertTriangle } from 'lucide-react';
import {
  type ApertureCompareMode,
  bodyBlockageKnifeEdge,
  evaluateMmwaveScaling,
} from '../../kernel/channel/mmwave';
import { type PhaseQuantBits, evaluateRisLink } from '../../kernel/channel/ris';
import { MathProse } from '../RichText.tsx';
import { HardwareSpecimenStrip } from '../HardwareSpecimenStrip.tsx';
import { SANDBOX_HARDWARE } from '../../data/hardwareRealismCatalog.ts';

interface S7MmWaveRisProps {
  onWriteAtmoToBudget?: (payload: { lossDb: number; label: string; source: string }) => void;
}

export function S7MmWaveRis({ onWriteAtmoToBudget }: S7MmWaveRisProps) {
  const [tab, setTab] = useState<'mmwave' | 'ris'>('mmwave');

  // Tab 1: mmWave & Body Blockage
  const [distM, setDistM] = useState(100);
  const [mode, setMode] = useState<ApertureCompareMode>('both_fixed');
  const [sideCm, setSideCm] = useState(10);
  const [includeAtmo, setIncludeAtmo] = useState(true);
  const [rainRate, setRainRate] = useState(25);
  const [includeBody, setIncludeBody] = useState(true);
  const [probeFreqGhz, setProbeFreqGhz] = useState(28);
  const [writtenMsg, setWrittenMsg] = useState('');

  // Tab 2: RIS
  const [risFreqGhz, setRisFreqGhz] = useState(28);
  const [d1M, setD1M] = useState(50);
  const [d2M, setD2M] = useState(10);
  const [nExp, setNExp] = useState(10); // 2^10 = 1024 elements
  const [directBlockDb, setDirectBlockDb] = useState(25);
  const [implLossDb, setImplLossDb] = useState(0);
  const [quantBits, setQuantBits] = useState<PhaseQuantBits>(0);

  const areaM2 = Math.pow(sideCm / 100, 2);

  // Tab 1 frequency sweep 1..300 GHz (log spaced)
  const mmSweep = useMemo(() => {
    const pts: Array<{
      f: number;
      iso: number;
      one: number;
      both: number;
      activeWithAtmo: number;
    }> = [];
    for (let i = 0; i <= 120; i++) {
      const f = Math.pow(10, (Math.log10(300) * i) / 120);
      const rIso = evaluateMmwaveScaling({ freqGhz: f, distM, mode: 'iso_both', apertureAreaM2: areaM2 });
      const rOne = evaluateMmwaveScaling({ freqGhz: f, distM, mode: 'one_fixed', apertureAreaM2: areaM2 });
      const rBoth = evaluateMmwaveScaling({ freqGhz: f, distM, mode: 'both_fixed', apertureAreaM2: areaM2 });
      const rAct = evaluateMmwaveScaling({
        freqGhz: f,
        distM,
        mode,
        apertureAreaM2: areaM2,
        rainRateMmH: includeAtmo ? rainRate : 0,
      });
      pts.push({
        f,
        iso: rIso.netLossDb,
        one: rOne.netLossDb,
        both: rBoth.netLossDb,
        activeWithAtmo: includeAtmo ? rAct.totalWithAtmoDb : rAct.netLossDb,
      });
    }
    return pts;
  }, [distM, areaM2, mode, includeAtmo, rainRate]);

  const probeLink = useMemo(
    () =>
      evaluateMmwaveScaling({
        freqGhz: probeFreqGhz,
        distM,
        mode,
        apertureAreaM2: areaM2,
        rainRateMmH: includeAtmo ? rainRate : 0,
      }),
    [probeFreqGhz, distM, mode, areaM2, includeAtmo, rainRate],
  );

  const bodyBlock = useMemo(
    () => bodyBlockageKnifeEdge(probeFreqGhz, Math.max(5, distM - 5), 5, 0.25),
    [probeFreqGhz, distM],
  );

  // Tab 2 RIS analysis
  const nElements = Math.round(Math.pow(2, nExp));
  const risNow = useMemo(
    () =>
      evaluateRisLink({
        freqGhz: risFreqGhz,
        d1M,
        d2M,
        nElements,
        directBlockDb,
        implLossDb,
        quantBits,
      }),
    [risFreqGhz, d1M, d2M, nElements, directBlockDb, implLossDb, quantBits],
  );

  const risSweep = useMemo(() => {
    const arr: Array<{ n: number; casc: number; dir: number }> = [];
    for (let e = 4; e <= 16; e += 0.5) {
      const n = Math.pow(2, e);
      const r = evaluateRisLink({
        freqGhz: risFreqGhz,
        d1M,
        d2M,
        nElements: n,
        directBlockDb,
        implLossDb,
        quantBits,
      });
      arr.push({ n, casc: r.cascadedGainDb, dir: r.directGainDb });
    }
    return arr;
  }, [risFreqGhz, d1M, d2M, directBlockDb, implLossDb, quantBits]);

  // SVG layout helpers
  const w = 520;
  const h = 250;
  const padL = 48;
  const padR = 16;
  const padT = 18;
  const padB = 30;
  const pW = w - padL - padR;
  const pH = h - padT - padB;

  // Tab 1 coords
  const mapFX = (f: number) => padL + (Math.log10(Math.max(1, f)) / Math.log10(300)) * pW;
  const mapLossY = (db: number) => padT + ((150 - Math.max(10, Math.min(150, db))) / 140) * pH;
  const pathFrom = (key: 'iso' | 'one' | 'both' | 'activeWithAtmo') =>
    mmSweep
      .map((d, i) => `${i === 0 ? 'M' : 'L'}${mapFX(d.f).toFixed(1)},${mapLossY(d[key]).toFixed(1)}`)
      .join(' ');

  // Tab 2 coords (N from 16 to 65536, Gain from -170 to -50 dB)
  const mapNX = (n: number) => padL + ((Math.log2(Math.max(16, n)) - 4) / 12) * pW;
  const mapGainY = (db: number) => padT + ((-50 - Math.max(-170, Math.min(-50, db))) / 120) * pH;
  const risCascPath = risSweep
    .map((d, i) => `${i === 0 ? 'M' : 'L'}${mapNX(d.n).toFixed(1)},${mapGainY(d.casc).toFixed(1)}`)
    .join(' ');

  return (
    <MathProse>
    <div className="sandbox-card" id="sandbox-S7">
      <div className="sandbox-head">
        <div>
          <span className="sandbox-kicker">交互仿真实验 S7 · 毫米波、太赫兹与智能超表面 (RIS)</span>
          <h4 className="sandbox-title">拆穿“高频损耗更大”的假象，并用第 9 章菲涅耳区核对 RIS 面积门槛</h4>
        </div>
        <div className="sandbox-actions">
          <button
            type="button"
            className={`chip-btn ${tab === 'mmwave' ? 'active' : ''}`}
            onClick={() => setTab('mmwave')}
          >
            ① 毫米波标度与人体遮挡
          </button>
          <button
            type="button"
            className={`chip-btn ${tab === 'ris' ? 'active' : ''}`}
            onClick={() => setTab('ris')}
          >
            ② RIS 级联路径与菲涅耳门槛
          </button>
        </div>
      </div>

      <HardwareSpecimenStrip
        specimen={SANDBOX_HARDWARE.S7MmWaveRis}
        variant="sandbox"
        liveStatus={
          tab === 'mmwave'
            ? `毫米波标度 ${probeFreqGhz} GHz · 距离 ${distM} m · 口径 ${sideCm}×${sideCm} cm`
            : `智能反射面 RIS ${nElements} 单元 (${risFreqGhz} GHz) · d₁=${d1M} m / d₂=${d2M} m · ${quantBits}-bit 相位量化`
        }
      />

      {tab === 'mmwave' ? (
        <div className="ch12-s7-grid" style={{ gap: 14 }}>
          <div className="card" style={{ padding: '12px 14px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.78rem', marginBottom: 4 }}>
              <span style={{ fontWeight: 600 }}>净路径损耗 (dB) vs 载频 (1–300 GHz, d = {distM} m)</span>
              <span style={{ fontFamily: 'var(--font-mono)', color: 'var(--c-ink-3)' }}>
                口径 {sideCm}×{sideCm} cm · 复用第 9/10 章传播模型
              </span>
            </div>

            <svg viewBox={`0 0 ${w} ${h}`} style={{ width: '100%', height: 'auto', display: 'block' }}>
              {[20, 40, 60, 80, 100, 120, 140].map((db) => (
                <g key={db}>
                  <line x1={padL} y1={mapLossY(db)} x2={w - padR} y2={mapLossY(db)} stroke="var(--c-line)" strokeDasharray="3,3" />
                  <text x={padL - 5} y={mapLossY(db) + 3} textAnchor="end" fontSize="9.5" fill="var(--c-ink-3)" fontFamily="var(--font-mono)">
                    {db}
                  </text>
                </g>
              ))}
              {[1, 3.5, 10, 28, 60, 140, 300].map((f) => (
                <g key={f}>
                  <line x1={mapFX(f)} y1={padT} x2={mapFX(f)} y2={padT + pH} stroke="var(--c-line)" strokeOpacity="0.45" />
                  <text x={mapFX(f)} y={h - 12} textAnchor="middle" fontSize="9" fill="var(--c-ink-3)" fontFamily="var(--font-mono)">
                    {f}G
                  </text>
                </g>
              ))}
              {/* 60 GHz oxygen band highlight */}
              <rect x={mapFX(55)} y={padT} width={mapFX(66) - mapFX(55)} height={pH} fill="var(--c-warn)" fillOpacity="0.09" />
              <text x={mapFX(60)} y={padT + 12} textAnchor="middle" fontSize="8.8" fill="var(--c-warn)">60G O₂峰</text>

              <path d={pathFrom('iso')} fill="none" stroke="var(--c-warn)" strokeWidth="1.5" strokeDasharray="4,3" />
              <path d={pathFrom('one')} fill="none" stroke="var(--c-amp)" strokeWidth="1.5" strokeDasharray="4,3" />
              <path d={pathFrom('both')} fill="none" stroke="var(--c-ok)" strokeWidth="1.5" strokeDasharray="4,3" />
              <path d={pathFrom('activeWithAtmo')} fill="none" stroke="var(--c-beam)" strokeWidth="2.4" />

              {/* Probe frequency vertical cursor */}
              <line x1={mapFX(probeFreqGhz)} y1={padT} x2={mapFX(probeFreqGhz)} y2={padT + pH} stroke="var(--c-ink)" strokeDasharray="3,2" />
              <circle
                cx={mapFX(probeFreqGhz)}
                cy={mapLossY(includeAtmo ? probeLink.totalWithAtmoDb : probeLink.netLossDb)}
                r={4.5}
                fill="var(--c-beam)"
                stroke="var(--c-surface)"
                strokeWidth="1.5"
              />
            </svg>

            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, fontSize: '0.72rem', marginTop: 4, color: 'var(--c-ink-2)' }}>
              <span style={{ color: 'var(--c-warn)' }}>--- 双端全向 (+20 dB/十倍频)</span>
              <span style={{ color: 'var(--c-amp)' }}>--- 单端定口径 (与频率无关!)</span>
              <span style={{ color: 'var(--c-ok)' }}>--- 双端定口径 (−20 dB/十倍频!)</span>
              <span style={{ color: 'var(--c-beam)', fontWeight: 700 }}>━━ 当前模式{includeAtmo ? ' + 气体/雨衰' : ''}</span>
            </div>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            <div className="card" style={{ padding: '12px 14px', display: 'flex', flexDirection: 'column', gap: 10 }}>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                {(
                  [
                    ['iso_both', '双端全向'],
                    ['one_fixed', '单端定口径'],
                    ['both_fixed', '双端定口径'],
                  ] as Array<[ApertureCompareMode, string]>
                ).map(([m, label]) => (
                  <button
                    key={m}
                    type="button"
                    className={`chip-btn ${mode === m ? 'active' : ''}`}
                    onClick={() => setMode(m)}
                  >
                    {label}
                  </button>
                ))}
              </div>

              <label className="ctrl-label">
                <span>探针载频 f = <strong>{probeFreqGhz} GHz</strong>（波束宽 HPBW ≈ {probeLink.hpbwDeg.toFixed(1)}°）</span>
                <input
                  type="range"
                  min={1}
                  max={140}
                  step={0.5}
                  value={probeFreqGhz}
                  onChange={(e) => setProbeFreqGhz(Number(e.target.value))}
                />
              </label>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
                <label className="ctrl-label">
                  <span>距离 d = <strong>{distM} m</strong></span>
                  <input type="range" min={10} max={500} step={10} value={distM} onChange={(e) => setDistM(Number(e.target.value))} />
                </label>
                <label className="ctrl-label">
                  <span>物理口径边长 = <strong>{sideCm} cm</strong></span>
                  <input type="range" min={5} max={30} step={1} value={sideCm} onChange={(e) => setSideCm(Number(e.target.value))} />
                </label>
              </div>

              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, alignItems: 'center', fontSize: '0.78rem' }}>
                <label style={{ display: 'flex', alignItems: 'center', gap: 5, cursor: 'pointer' }}>
                  <input type="checkbox" checked={includeAtmo} onChange={(e) => setIncludeAtmo(e.target.checked)} />
                  叠加第 10 章气体 + 降雨 ({rainRate} mm/h)
                </label>
                {includeAtmo && (
                  <input
                    type="range"
                    min={0}
                    max={100}
                    step={5}
                    value={rainRate}
                    onChange={(e) => setRainRate(Number(e.target.value))}
                    style={{ width: 90 }}
                    aria-label="雨强"
                  />
                )}
              </div>

              <label style={{ display: 'flex', alignItems: 'center', gap: 5, fontSize: '0.78rem', cursor: 'pointer' }}>
                <input type="checkbox" checked={includeBody} onChange={(e) => setIncludeBody(e.target.checked)} />
                叠加第 9 章人体遮挡绕射（距手机 5 m，半宽 0.25 m）
                <span
                  style={{
                    fontSize: '0.68rem',
                    padding: '1px 5px',
                    borderRadius: 4,
                    background: 'var(--c-surface-2)',
                    border: '1px solid var(--c-approx)',
                    color: 'var(--c-approx)',
                    fontFamily: 'var(--font-mono)',
                  }}
                >
                  单刀刃近似 A6
                </span>
              </label>
            </div>

            <div className="card" style={{ padding: '10px 12px', display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: 8 }}>
              <div>
                <div style={{ fontSize: '0.7rem', color: 'var(--c-ink-3)' }}>FSPL / 单端口径增益</div>
                <div style={{ fontFamily: 'var(--font-mono)', fontWeight: 700, fontSize: '0.94rem' }}>
                  {probeLink.fsplDb.toFixed(1)} dB / +{probeLink.apertureGainDbi.toFixed(1)} dBi
                </div>
                <div style={{ fontSize: '0.7rem', color: 'var(--c-ink-3)' }}>
                  净路径损耗 {probeLink.netLossDb.toFixed(1)} dB
                </div>
              </div>
              <div>
                <div style={{ fontSize: '0.7rem', color: 'var(--c-ink-3)' }}>大气(气+雨) / 人体单刀刃遮挡</div>
                <div style={{ fontFamily: 'var(--font-mono)', fontWeight: 700, fontSize: '0.94rem', color: 'var(--c-warn)' }}>
                  {(probeLink.gasLossDb + probeLink.rainLossDb).toFixed(2)} dB / {includeBody ? `${bodyBlock.lossDb.toFixed(1)} dB` : '关'}
                </div>
                <div style={{ fontSize: '0.7rem', color: 'var(--c-ink-3)' }}>
                  第一菲涅耳半径 r₁ = {(bodyBlock.r1M * 100).toFixed(1)} cm
                </div>
              </div>
            </div>

            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
              <span style={{ fontSize: '0.73rem', color: 'var(--c-ok)', fontFamily: 'var(--font-mono)' }}>
                {writtenMsg || '28 GHz 双端定口径净损耗反而比 3.5 GHz 少 18.1 dB！'}
              </span>
              <button
                type="button"
                className="btn btn-sm btn-primary"
                onClick={() => {
                  const atmo = probeLink.gasLossDb + probeLink.rainLossDb;
                  onWriteAtmoToBudget?.({
                    lossDb: atmo,
                    label: `${probeFreqGhz} GHz 气体+雨衰 (${rainRate} mm/h, ${distM} m)`,
                    source: 'ch12.S7 → ch10.propAtmo',
                  });
                  setWrittenMsg(`已写入大气槽位 −${atmo.toFixed(2)} dB`);
                }}
              >
                <ArrowDownToLine size={13} /> 写入大气槽位
              </button>
            </div>
          </div>
        </div>
      ) : (
        <div className="ch12-s7-grid" style={{ gap: 14 }}>
          <div className="card" style={{ padding: '12px 14px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.78rem', marginBottom: 4 }}>
              <span style={{ fontWeight: 600 }}>RIS 级联路径增益 vs 被遮挡直达路径 ({risFreqGhz} GHz)</span>
              <span style={{ fontFamily: 'var(--font-mono)', color: 'var(--c-ink-3)' }}>
                斜率 +6 dB / 阵元翻倍 (N²)
              </span>
            </div>

            <svg viewBox={`0 0 ${w} ${h}`} style={{ width: '100%', height: 'auto', display: 'block' }}>
              {[-60, -80, -100, -120, -140, -160].map((g) => (
                <g key={g}>
                  <line x1={padL} y1={mapGainY(g)} x2={w - padR} y2={mapGainY(g)} stroke="var(--c-line)" strokeDasharray="3,3" />
                  <text x={padL - 5} y={mapGainY(g) + 3} textAnchor="end" fontSize="9.5" fill="var(--c-ink-3)" fontFamily="var(--font-mono)">
                    {g}
                  </text>
                </g>
              ))}
              {[16, 64, 256, 1024, 4096, 16384, 65536].map((n) => (
                <g key={n}>
                  <line x1={mapNX(n)} y1={padT} x2={mapNX(n)} y2={padT + pH} stroke="var(--c-line)" strokeOpacity="0.45" />
                  <text x={mapNX(n)} y={h - 12} textAnchor="middle" fontSize="9" fill="var(--c-ink-3)" fontFamily="var(--font-mono)">
                    {n >= 1024 ? `${n / 1024}k` : n}
                  </text>
                </g>
              ))}

              {/* Direct blocked path horizontal line */}
              <line
                x1={padL}
                y1={mapGainY(risNow.directGainDb)}
                x2={w - padR}
                y2={mapGainY(risNow.directGainDb)}
                stroke="var(--c-warn)"
                strokeWidth="1.8"
                strokeDasharray="5,3"
              />
              <text
                x={padL + 6}
                y={mapGainY(risNow.directGainDb) - 5}
                fontSize="9.5"
                fill="var(--c-warn)"
                fontFamily="var(--font-mono)"
                fontWeight={700}
              >
                直达路径 (遮挡 {directBlockDb} dB): {risNow.directGainDb.toFixed(1)} dB
              </text>

              {/* Cascaded RIS gain curve */}
              <path d={risCascPath} fill="none" stroke="var(--c-beam)" strokeWidth="2.4" />
              <circle
                cx={mapNX(nElements)}
                cy={mapGainY(risNow.cascadedGainDb)}
                r={5}
                fill={risNow.diffDb >= 0 ? 'var(--c-ok)' : 'var(--c-beam)'}
                stroke="var(--c-surface)"
                strokeWidth="1.5"
              />
            </svg>

            <div style={{ fontSize: '0.73rem', color: 'var(--c-ink-2)', marginTop: 4 }}>
              <strong>第 9 章菲涅耳区精确对接：</strong>
              无遮挡打平所需面积 A_be = λ d₁d₂/(d₁+d₂) = r₁² = <strong>{risNow.fresnelR1SqM2.toFixed(4)} m²</strong>
              （需 N ≈ {Math.round(risNow.breakEvenN).toLocaleString()} 元）；在直达被遮挡 {directBlockDb} dB 时，仅需{' '}
              <strong>N ≥ {Math.ceil(risNow.blockedBreakEvenN).toLocaleString()} 元</strong> 即可反超直达！
            </div>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            <div className="card" style={{ padding: '12px 14px', display: 'flex', flexDirection: 'column', gap: 9 }}>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
                <label className="ctrl-label">
                  <span>载频 = <strong>{risFreqGhz} GHz</strong></span>
                  <input type="range" min={3.5} max={60} step={0.5} value={risFreqGhz} onChange={(e) => setRisFreqGhz(Number(e.target.value))} />
                </label>
                <label className="ctrl-label">
                  <span>阵元数 N = <strong>{nElements.toLocaleString()}</strong> (边长 {(risNow.sideM * 100).toFixed(1)} cm)</span>
                  <input type="range" min={4} max={16} step={0.25} value={nExp} onChange={(e) => setNExp(Number(e.target.value))} />
                </label>
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
                <label className="ctrl-label">
                  <span>基站→RIS 距离 d₁ = <strong>{d1M} m</strong></span>
                  <input type="range" min={2} max={200} step={1} value={d1M} onChange={(e) => setD1M(Number(e.target.value))} />
                </label>
                <label className="ctrl-label">
                  <span>RIS→手机距离 d₂ = <strong>{d2M} m</strong></span>
                  <input type="range" min={2} max={200} step={1} value={d2M} onChange={(e) => setD2M(Number(e.target.value))} />
                </label>
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
                <label className="ctrl-label">
                  <span>直达路径遮挡 = <strong>{directBlockDb} dB</strong></span>
                  <input type="range" min={0} max={40} step={1} value={directBlockDb} onChange={(e) => setDirectBlockDb(Number(e.target.value))} />
                </label>
                <label className="ctrl-label">
                  <span>实现/反射损耗 = <strong>{implLossDb} dB</strong></span>
                  <input type="range" min={0} max={10} step={0.5} value={implLossDb} onChange={(e) => setImplLossDb(Number(e.target.value))} />
                </label>
              </div>

              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, alignItems: 'center' }}>
                <span style={{ fontSize: '0.76rem', color: 'var(--c-ink-3)' }}>移相量化:</span>
                {(
                  [
                    [0, '连续 (0 dB)'],
                    [2, '2-bit (−0.91 dB)'],
                    [1, '1-bit (−3.92 dB)'],
                  ] as Array<[PhaseQuantBits, string]>
                ).map(([b, lbl]) => (
                  <button
                    key={b}
                    type="button"
                    className={`chip-btn ${quantBits === b ? 'active' : ''}`}
                    onClick={() => setQuantBits(b)}
                  >
                    {lbl}
                  </button>
                ))}
              </div>
            </div>

            <div className="card" style={{ padding: '10px 12px', display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: 8 }}>
              <div>
                <div style={{ fontSize: '0.7rem', color: 'var(--c-ink-3)' }}>RIS 级联增益 / 相对直达</div>
                <div
                  style={{
                    fontFamily: 'var(--font-mono)',
                    fontWeight: 700,
                    fontSize: '0.96rem',
                    color: risNow.diffDb >= 0 ? 'var(--c-ok)' : 'var(--c-warn)',
                  }}
                >
                  {risNow.cascadedGainDb.toFixed(1)} dB ({risNow.diffDb >= 0 ? '+' : ''}
                  {risNow.diffDb.toFixed(1)} dB)
                </div>
                <div style={{ fontSize: '0.7rem', color: 'var(--c-ink-3)' }}>
                  面板面积 {risNow.areaM2.toFixed(4)} m² · 量化损耗 {risNow.quantLossDb.toFixed(2)} dB
                </div>
              </div>
              <div>
                <div style={{ fontSize: '0.7rem', color: 'var(--c-ink-3)' }}>夫琅禾费远场距离 2D²/λ</div>
                <div
                  style={{
                    fontFamily: 'var(--font-mono)',
                    fontWeight: 700,
                    fontSize: '0.96rem',
                    color: risNow.inNearField ? 'var(--c-warn)' : 'var(--c-ink)',
                  }}
                >
                  {risNow.farFieldM.toFixed(1)} m
                </div>
                <div style={{ fontSize: '0.7rem', color: risNow.inNearField ? 'var(--c-warn)' : 'var(--c-ink-3)' }}>
                  {risNow.inNearField ? '已进入近场区！需改用近场球面波聚焦' : '处于远场区 (min(d₁,d₂) > 2D²/λ)'}
                </div>
              </div>
            </div>

            {risNow.inNearField && (
              <div
                style={{
                  display: 'flex',
                  gap: 6,
                  alignItems: 'center',
                  padding: '7px 10px',
                  borderRadius: 6,
                  background: 'var(--c-surface-2)',
                  border: '1px solid var(--c-warn)',
                  fontSize: '0.75rem',
                  color: 'var(--c-warn)',
                }}
              >
                <AlertTriangle size={14} />
                <span>
                  当前 2D²/λ = {risNow.farFieldM.toFixed(1)} m 大于 min(d₁, d₂) = {Math.min(d1M, d2M)} m，远场乘积公式开始高估路径损耗，实际可转用球面波近场波束聚焦。
                </span>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
      </MathProse>
  );
}
