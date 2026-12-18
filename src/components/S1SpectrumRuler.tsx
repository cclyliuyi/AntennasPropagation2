import { useMemo, useState } from 'react';
import {
  ITU_BANDS,
  IEEE_BANDS,
  PHYSICAL_REFS,
  MEDIUM_PRESETS,
  wavelength,
  frequencyFromWavelength,
  electricalSize,
  phaseSpanDeg,
  classifyRegime,
  regimeLabelZh,
  getItuBand,
  getIeeeBand,
  nearestPhysicalRef,
  formatFreq,
  formatLength,
} from '../kernel/index.ts';
import { MathProse } from './RichText.tsx';
import { HardwareSpecimenStrip } from './HardwareSpecimenStrip.tsx';
import { SANDBOX_HARDWARE } from '../data/hardwareRealismCatalog.ts';

export interface S1State {
  freqHz: number;
  mediumOn: boolean;
  epsR: number;
  showStructure: boolean;
  ellM: number;
  rulerMode: 'full' | 'half' | 'quarter';
  showIeee: boolean;
}

interface S1SpectrumRulerProps {
  state: S1State;
  onChange: (next: Partial<S1State>) => void;
}

const F_LOG_MIN = Math.log10(3e3); // 3 kHz
const F_LOG_MAX = Math.log10(3e12); // 3 THz
const L_LOG_MIN = Math.log10(1e-4); // 0.1 mm
const L_LOG_MAX = Math.log10(1e7); // 10,000 km

export function S1SpectrumRuler({ state, onChange }: S1SpectrumRulerProps) {
  const [freqInput, setFreqInput] = useState('');
  const [draggingRuler, setDraggingRuler] = useState(false);

  const lam0 = wavelength(state.freqHz, 1);
  const effEpsR = state.mediumOn ? state.epsR : 1;
  const lamD = wavelength(state.freqHz, effEpsR);
  const eSize = electricalSize(state.ellM, state.freqHz, effEpsR);
  const dPhi = phaseSpanDeg(state.ellM, state.freqHz, effEpsR);
  const regime = classifyRegime(eSize);
  const itu = getItuBand(state.freqHz);
  const ieee = getIeeeBand(state.freqHz);

  const rulerFactor = state.rulerMode === 'full' ? 1 : state.rulerMode === 'half' ? 0.5 : 0.25;
  const rulerLenM = lamD * rulerFactor;
  const nearest = nearestPhysicalRef(rulerLenM);

  const fLog = Math.max(F_LOG_MIN, Math.min(F_LOG_MAX, Math.log10(state.freqHz)));
  const fPct = ((fLog - F_LOG_MIN) / (F_LOG_MAX - F_LOG_MIN)) * 100;

  const lLog = Math.max(L_LOG_MIN, Math.min(L_LOG_MAX, Math.log10(rulerLenM)));
  const lFrac = (lLog - L_LOG_MIN) / (L_LOG_MAX - L_LOG_MIN);

  const ellLogMin = Math.log10(1e-4);
  const ellLogMax = Math.log10(1e4);
  const ellLog = Math.max(ellLogMin, Math.min(ellLogMax, Math.log10(state.ellM)));
  const ellPct = ((ellLog - ellLogMin) / (ellLogMax - ellLogMin)) * 100;

  const epsLogMin = Math.log10(1);
  const epsLogMax = Math.log10(100);
  const epsPct = ((Math.log10(state.epsR) - epsLogMin) / (epsLogMax - epsLogMin)) * 100;

  // Build exact-phase wave path for Tier ②: air (left half) | medium (right half)
  const wavePaths = useMemo(() => {
    const W = 720;
    const midX = 360;
    const cy = 62;
    const amp = 32;
    const airPeriodsAcrossHalf = 2.0; // Left half spans 2.0 free-space wavelengths
    const pxPerLam0 = midX / airPeriodsAcrossHalf;
    const sqrtEps = Math.sqrt(effEpsR);

    const ptsAir: string[] = [];
    const ptsMed: string[] = [];
    for (let x = 16; x <= midX; x += 2) {
      const phase = (2 * Math.PI * (x - midX)) / pxPerLam0;
      const y = cy - amp * Math.sin(phase);
      ptsAir.push(`${x === 16 ? 'M' : 'L'} ${x.toFixed(1)} ${y.toFixed(1)}`);
    }
    for (let x = midX; x <= W - 16; x += 2) {
      // Continuous phase at boundary x = midX; wavenumber scales by sqrt(epsR)
      const phase = (2 * Math.PI * sqrtEps * (x - midX)) / pxPerLam0;
      const y = cy - amp * Math.sin(phase);
      ptsMed.push(`${x === midX ? 'M' : 'L'} ${x.toFixed(1)} ${y.toFixed(1)}`);
    }

    // Structure length ell overlay in medium/air wavelength units (clamped to display width)
    const structPx = Math.min(310, Math.max(4, eSize * (pxPerLam0 / sqrtEps)));
    return {
      airD: ptsAir.join(' '),
      medD: ptsMed.join(' '),
      pxPerLam0,
      pxPerLamD: pxPerLam0 / sqrtEps,
      structPx,
    };
  }, [effEpsR, eSize]);

  const handleRulerPointer = (clientX: number, svgEl: SVGSVGElement) => {
    const rect = svgEl.getBoundingClientRect();
    const xSvg = ((clientX - rect.left) / rect.width) * 720;
    const frac = Math.max(0, Math.min(1, (xSvg - 36) / 648));
    const targetLen = Math.pow(10, L_LOG_MIN + frac * (L_LOG_MAX - L_LOG_MIN));
    const targetLamD = targetLen / rulerFactor;
    const nextFreq = frequencyFromWavelength(targetLamD, effEpsR);
    onChange({ freqHz: Math.max(3e3, Math.min(3e12, nextFreq)) });
  };

  const applyManualFreq = () => {
    const raw = freqInput.trim().toLowerCase();
    if (!raw) return;
    const m = raw.match(/^([\d.]+)\s*(hz|khz|mhz|ghz|thz)?$/);
    if (!m) return;
    const val = parseFloat(m[1]);
    const unit = m[2] ?? 'hz';
    const mult: Record<string, number> = { hz: 1, khz: 1e3, mhz: 1e6, ghz: 1e9, thz: 1e12 };
    const hz = val * (mult[unit] ?? 1);
    if (Number.isFinite(hz) && hz >= 1 && hz <= 3e12) {
      onChange({ freqHz: hz });
    }
  };

  return (
    <MathProse>
    <div className="sb" id="sb-S1">
      <div className="sb-head">
        <span className="sb-id">S1</span>
        <span className="sb-title">频谱–波长尺度尺</span>
        <span className="sb-sub">各预设均恢复自由空间和四分之一波长标尺。除 2 GHz 外，导线长 15 cm。</span>
        <span className="sp" />
        {[600,625].map(mhz=><button type="button" key={mhz} className="ibtn sm"
          aria-pressed={state.freqHz===mhz*1e6 && !state.mediumOn}
          onClick={()=>{
            setFreqInput('');
            onChange({freqHz:mhz*1e6, mediumOn:false, epsR:4.4, ellM:.15, showStructure:true, rulerMode:'quarter', showIeee:false});
          }}>{mhz} MHz</button>)}
        <button type="button" className="ibtn sm" onClick={() => {
          setFreqInput('');
          onChange({freqHz: 1e9, mediumOn:false, epsR:4.4, ellM:0.15, showStructure:true, rulerMode:'quarter', showIeee:false});
        }}>1 GHz 对照</button>
        <button type="button" className="ibtn sm" onClick={() => {
          setFreqInput('');
          onChange({freqHz: 2e9, mediumOn:false, ellM:0.075, showStructure:true, rulerMode:'quarter'});
        }}>2 GHz · 7.5 cm</button>
        <button type="button" className="ibtn sm" onClick={() => {
          setFreqInput('');
          onChange({freqHz: 5e8, mediumOn:false, epsR:4.4, ellM:0.15, showStructure:true, rulerMode:'quarter', showIeee:false});
        }}>复位到 500 MHz</button>
        <span className="fwd-tag">第 4、7 章将讨论介质加载</span>
      </div>

      <div className="ch1-spacing" data-no-math="true" role="status">
        <span>{formatFreq(state.freqHz)} 下，自由空间的四分之一波长为 <b>{formatLength(lam0/4,4)}</b></span>
        <span>机身只留 12 cm，{Math.abs(.12-lam0/4)<1e-10 ? '刚好装下' :
          (lam0/4>.12 ? '还差 ' : '还剩 ')+formatLength(Math.abs(.12-lam0/4),3)}。</span>
      </div>
      <HardwareSpecimenStrip
        specimen={SANDBOX_HARDWARE.S1SpectrumRuler}
        variant="sandbox"
        liveStatus={`当前频率 ${formatFreq(state.freqHz)} · 真空波长 λ₀ = ${formatLength(lam0)} · 估算长度 λ₀/4 = ${formatLength(lam0 / 4)} (${itu.code})`}
      />

      <div className="sb-body cols-2">
        <div className="sb-main" style={{ padding: '12px 16px', display: 'flex', flexDirection: 'column', gap: 12 }}>
          {/* Tier ①: ITU + Optional IEEE Spectrum Bar */}
          <div>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 4 }}>
              <span style={{ fontSize: 12, color: 'var(--c-ink3)' }}>① 无线电频谱带（3 kHz – 3 THz 对数轴）</span>
              <label className="chk" style={{ fontSize: 12 }}>
                <input
                  type="checkbox"
                  checked={state.showIeee}
                  onChange={(e) => onChange({ showIeee: e.target.checked })}
                />
                显示 IEEE 雷达波段
              </label>
            </div>
            <svg viewBox="0 0 720 68" style={{ width: '100%', height: 'auto', display: 'block' }}>
              {ITU_BANDS.map((b, idx) => {
                const x0 = 16 + ((Math.log10(b.fMin) - F_LOG_MIN) / (F_LOG_MAX - F_LOG_MIN)) * 688;
                const x1 = 16 + ((Math.log10(b.fMax) - F_LOG_MIN) / (F_LOG_MAX - F_LOG_MIN)) * 688;
                const isAct = b.code === itu.code;
                return (
                  <g
                    key={b.code}
                    style={{ cursor: 'pointer' }}
                    onClick={() => onChange({ freqHz: Math.sqrt(b.fMin * b.fMax) })}
                  >
                    <rect
                      x={x0}
                      y={4}
                      width={Math.max(1, x1 - x0 - 1)}
                      height={26}
                      rx={2}
                      fill={
                        isAct
                          ? 'color-mix(in srgb, var(--c-geom) 24%, var(--c-panel))'
                          : idx % 2 === 0
                            ? 'var(--c-sunk)'
                            : 'var(--c-panel)'
                      }
                      stroke={isAct ? 'var(--c-geom)' : 'var(--c-rule)'}
                    />
                    <text
                      x={(x0 + x1) / 2}
                      y={21}
                      textAnchor="middle"
                      fontSize="11"
                      fontFamily="var(--f-mono)"
                      fill={isAct ? 'var(--c-geom)' : 'var(--c-ink2)'}
                      fontWeight={isAct ? '600' : '400'}
                    >
                      {b.code}
                    </text>
                  </g>
                );
              })}

              {/* Optional IEEE radar bands */}
              {state.showIeee &&
                IEEE_BANDS.map((b) => {
                  const x0 = 16 + ((Math.log10(b.fMin) - F_LOG_MIN) / (F_LOG_MAX - F_LOG_MIN)) * 688;
                  const x1 = 16 + ((Math.log10(b.fMax) - F_LOG_MIN) / (F_LOG_MAX - F_LOG_MIN)) * 688;
                  const isAct = ieee?.code === b.code;
                  return (
                    <g key={b.code}>
                      <rect
                        x={x0}
                        y={33}
                        width={Math.max(1, x1 - x0 - 0.8)}
                        height={15}
                        fill={isAct ? 'color-mix(in srgb, var(--c-beam) 20%, var(--c-panel))' : 'var(--c-panel)'}
                        stroke={isAct ? 'var(--c-beam)' : 'var(--c-rule)'}
                      />
                      <text x={(x0 + x1) / 2} y={44} textAnchor="middle" fontSize="9.5" fontFamily="var(--f-mono)" fill={isAct ? 'var(--c-beam)' : 'var(--c-ink3)'}>
                        {b.code}
                      </text>
                    </g>
                  );
                })}

              {/* Decade tick marks */}
              {[3, 4, 5, 6, 7, 8, 9, 10, 11, 12].map((exp) => {
                const x = 16 + ((exp - F_LOG_MIN) / (F_LOG_MAX - F_LOG_MIN)) * 688;
                const label =
                  exp === 3 ? '3k' : exp === 6 ? '1M' : exp === 9 ? '1G' : exp === 12 ? '1T' : `10^${exp}`;
                if (![3, 6, 9, 12].includes(exp) && exp !== 4 && exp !== 7 && exp !== 10) return null;
                const niceLabel: Record<number, string> = {
                  3: '3 kHz', 4: '10 kHz', 6: '1 MHz', 7: '10 MHz', 9: '1 GHz', 10: '10 GHz', 12: '1 THz',
                };
                return (
                  <text key={exp} x={x} y={62} textAnchor="middle" fontSize="10" fontFamily="var(--f-mono)" fill="var(--c-ink3)">
                    {niceLabel[exp] ?? label}
                  </text>
                );
              })}

              {/* Current frequency needle */}
              {(() => {
                const xNow = 16 + (fPct / 100) * 688;
                return (
                  <g>
                    <line x1={xNow} y1={0} x2={xNow} y2={52} stroke="var(--c-geom)" strokeWidth="2" />
                    <polygon points={`${xNow},2 ${xNow - 4},8 ${xNow + 4},8`} fill="var(--c-geom)" />
                  </g>
                );
              })()}
            </svg>
          </div>

          {/* Tier ②: Air | Medium Real-Phase Wave Window + Structure ell Overlay */}
          <div>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 4 }}>
              <span style={{ fontSize: 12, color: 'var(--c-ink3)' }}>
                ② 波形窗：空气 | {state.mediumOn ? `介质 (εr = ${state.epsR.toFixed(1)})` : '空气 (介质关)'}
              </span>
              <span style={{ fontSize: 11, color: 'var(--c-ink3)' }}>为突出波长变化，未画界面反射波</span>
            </div>
            <svg viewBox="0 0 720 124" style={{ width: '100%', height: 'auto', display: 'block', border: '1px solid var(--c-rule)', borderRadius: 6, background: 'var(--c-paper)' }}>
              {/* Right half medium fill */}
              {state.mediumOn && (
                <rect x={360} y={0} width={360} height={124} fill="var(--c-medium-2)" opacity="0.45" />
              )}
              <line x1={16} y1={62} x2={704} y2={62} stroke="var(--c-rule)" strokeDasharray="3 3" />
              <line x1={360} y1={0} x2={360} y2={124} stroke="var(--c-rule2)" strokeWidth="1.2" />

              {/* Exact-phase wave */}
              <path d={wavePaths.airD} fill="none" stroke="var(--c-efield)" strokeWidth="2" />
              <path d={wavePaths.medD} fill="none" stroke="var(--c-efield)" strokeWidth="2" />

              {/* Wavelength dimension brackets */}
              <g>
                <line x1={360 - wavePaths.pxPerLam0} y1={18} x2={360} y2={18} stroke="var(--c-geom)" strokeWidth="1.4" />
                <line x1={360 - wavePaths.pxPerLam0} y1={13} x2={360 - wavePaths.pxPerLam0} y2={23} stroke="var(--c-geom)" strokeWidth="1.4" />
                <line x1={360} y1={13} x2={360} y2={23} stroke="var(--c-geom)" strokeWidth="1.4" />
                <text x={360 - wavePaths.pxPerLam0 / 2} y={13} textAnchor="middle" fontSize="11" fontFamily="var(--f-mono)" fill="var(--c-geom)">
                  λ₀ = {formatLength(lam0, 4)}
                </text>
              </g>
              <g>
                <line x1={360} y1={18} x2={360 + wavePaths.pxPerLamD} y2={18} stroke="var(--c-amp)" strokeWidth="1.4" />
                <line x1={360 + wavePaths.pxPerLamD} y1={13} x2={360 + wavePaths.pxPerLamD} y2={23} stroke="var(--c-amp)" strokeWidth="1.4" />
                <text x={360 + Math.max(46, wavePaths.pxPerLamD / 2)} y={13} textAnchor="middle" fontSize="11" fontFamily="var(--f-mono)" fill="var(--c-amp)">
                  λd = {formatLength(lamD, 4)}
                </text>
              </g>

              {/* Structure ell overlay */}
              {state.showStructure && (
                <g>
                  <line
                    x1={380}
                    y1={104}
                    x2={380 + wavePaths.structPx}
                    y2={104}
                    stroke="var(--c-current)"
                    strokeWidth="4"
                    strokeLinecap="round"
                  />
                  <circle cx={380} cy={104} r="3.5" fill="var(--c-current)" />
                  <circle cx={380 + wavePaths.structPx} cy={104} r="3.5" fill="var(--c-current)" />
                  <text x={380} y={95} fontSize="11" fontFamily="var(--f-mono)" fill="var(--c-current)">
                    结构 ℓ = {formatLength(state.ellM, 3)}（{eSize.toFixed(eSize < 0.1 ? 3 : 2)}λ，两端相位差 Δφ = {dPhi < 1 ? dPhi.toExponential(1) : dPhi.toFixed(1)}°）
                  </text>
                </g>
              )}

              <text x={24} y={114} fontSize="11" fill="var(--c-ink3)" fontFamily="var(--f-ui)">空气（v = c）</text>
              <text x={696} y={114} textAnchor="end" fontSize="11" fill="var(--c-ink3)" fontFamily="var(--f-ui)">
                {state.mediumOn ? `介质（v = c / ${Math.sqrt(effEpsR).toFixed(2)}，频率不变）` : '介质关闭'}
              </text>
            </svg>
          </div>

          {/* Tier ③: Logarithmic Physical-Object Ladder (0.1 mm – 10 000 km) */}
          <div>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 4 }}>
              <span style={{ fontSize: 12, color: 'var(--c-ink3)' }}>
                ③ 实物尺度梯子（点任一实物吸附；拖动金色标尺反向改频率）
              </span>
              <span className="num" style={{ fontSize: 12, color: 'var(--c-geom)' }}>
                当前标尺 ≈ {nearest.ratio.toFixed(nearest.ratio < 10 ? 2 : 1)} × {nearest.obj.name}
              </span>
            </div>
            <svg
              viewBox="0 0 720 138"
              style={{ width: '100%', height: 'auto', display: 'block', border: '1px solid var(--c-rule)', borderRadius: 6, background: 'var(--c-paper)', cursor: draggingRuler ? 'grabbing' : 'ew-resize' }}
              onPointerDown={(e) => {
                setDraggingRuler(true);
                e.currentTarget.setPointerCapture(e.pointerId);
                handleRulerPointer(e.clientX, e.currentTarget);
              }}
              onPointerMove={(e) => {
                if (draggingRuler) handleRulerPointer(e.clientX, e.currentTarget);
              }}
              onPointerUp={() => setDraggingRuler(false)}
            >
              {/* Log scale axis */}
              <line x1={36} y1={96} x2={684} y2={96} stroke="var(--c-rule2)" strokeWidth="1.4" />

              {/* Golden ruler bar from 0.1 mm to current rulerLenM */}
              <line
                x1={36}
                y1={96}
                x2={36 + lFrac * 648}
                y2={96}
                stroke="var(--c-geom)"
                strokeWidth="4"
                strokeLinecap="round"
              />
              <circle cx={36 + lFrac * 648} cy={96} r={6} fill="var(--c-panel)" stroke="var(--c-geom)" strokeWidth="2.4" />
              <text
                x={Math.max(84, Math.min(636, 36 + lFrac * 648))}
                y={120}
                textAnchor="middle"
                fontSize="11.5"
                fontFamily="var(--f-mono)"
                fill="var(--c-geom)"
                fontWeight="600"
              >
                {state.rulerMode === 'full' ? 'λ' : state.rulerMode === 'half' ? 'λ/2' : 'λ/4'} = {formatLength(rulerLenM, 4)}
              </text>

              {/* Clickable physical reference objects (3-row stagger eliminates collisions) */}
              {PHYSICAL_REFS.map((obj, idx) => {
                const frac = (Math.log10(obj.lengthM) - L_LOG_MIN) / (L_LOG_MAX - L_LOG_MIN);
                const x = 36 + frac * 648;
                const isNear = obj.id === nearest.obj.id;
                const rowY = idx % 3 === 0 ? 18 : idx % 3 === 1 ? 45 : 72;
                return (
                  <g
                    key={obj.id}
                    style={{ cursor: 'pointer' }}
                    onPointerDown={(e) => {
                      e.stopPropagation();
                      const nextFreq = frequencyFromWavelength(obj.lengthM / rulerFactor, effEpsR);
                      onChange({ freqHz: Math.max(3e3, Math.min(3e12, nextFreq)) });
                    }}
                  >
                    <line x1={x} y1={rowY + 12} x2={x} y2={94} stroke={isNear ? 'var(--c-geom)' : 'var(--c-rule2)'} strokeDasharray="2 2" />
                    <circle cx={x} cy={96} r={isNear ? 3.5 : 2.2} fill={isNear ? 'var(--c-geom)' : 'var(--c-ink3)'} />
                    <text
                      x={x}
                      y={rowY}
                      textAnchor="middle"
                      fontSize="10"
                      fontFamily="var(--f-ui)"
                      fill={isNear ? 'var(--c-ink)' : 'var(--c-ink2)'}
                      fontWeight={isNear ? '600' : '400'}
                    >
                      {obj.name}
                    </text>
                    <text
                      x={x}
                      y={rowY + 10}
                      textAnchor="middle"
                      fontSize="9"
                      fontFamily="var(--f-mono)"
                      fill="var(--c-ink3)"
                    >
                      {obj.note}
                    </text>
                  </g>
                );
              })}
            </svg>
          </div>
        </div>

        {/* Right Controls & Readout Panel */}
        <div className="sb-side">
          <div className="grp">
            <div className="grp-t">频率与标尺</div>
            <div className="sl" data-tok="geom">
              <label htmlFor="s1-freq"><i>f</i>频率</label>
              <input
                id="s1-freq"
                type="range"
                min={F_LOG_MIN}
                max={F_LOG_MAX}
                step={0.005}
                value={fLog}
                style={{ ['--p' as string]: `${fPct}%` }}
                onChange={(e) => onChange({ freqHz: Math.pow(10, parseFloat(e.target.value)) })}
              />
              <output>{formatFreq(state.freqHz)}</output>
            </div>
            <div className="row" style={{ gap: 6 }}>
              <input
                type="text"
                placeholder="键入如 50Hz / 2.45GHz"
                value={freqInput}
                onChange={(e) => setFreqInput(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && applyManualFreq()}
                style={{
                  flex: 1,
                  minWidth: 110,
                  height: 28,
                  padding: '0 8px',
                  fontSize: 12,
                  fontFamily: 'var(--f-mono)',
                  border: '1px solid var(--c-rule2)',
                  borderRadius: 6,
                  background: 'var(--c-paper)',
                }}
              />
              <button type="button" className="ibtn sm" onClick={applyManualFreq}>设定</button>
            </div>
            <div className="row">
              <span style={{ fontSize: 12, color: 'var(--c-ink2)' }}>标尺：</span>
              <div className="seg">
                {(['full', 'half', 'quarter'] as const).map((m) => (
                  <button
                    key={m}
                    type="button"
                    aria-pressed={state.rulerMode === m}
                    onClick={() => onChange({ rulerMode: m })}
                  >
                    {m === 'full' ? 'λ' : m === 'half' ? 'λ/2' : 'λ/4'}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="grp">
            <div className="grp-t">介质与结构电尺寸</div>
            <label className="chk">
              <input
                type="checkbox"
                checked={state.mediumOn}
                onChange={(e) => onChange({ mediumOn: e.target.checked })}
              />
              进入介质（波长缩短 √εr 倍）
            </label>
            {state.mediumOn && (
              <>
                <div className="sl" data-tok="amp">
                  <label htmlFor="s1-eps"><i>ε</i>r</label>
                  <input
                    id="s1-eps"
                    type="range"
                    min={epsLogMin}
                    max={epsLogMax}
                    step={0.005}
                    value={Math.log10(state.epsR)}
                    style={{ ['--p' as string]: `${epsPct}%` }}
                    onChange={(e) => onChange({ epsR: Math.pow(10, parseFloat(e.target.value)) })}
                  />
                  <output>{state.epsR.toFixed(1)}</output>
                </div>
                <div className="row" style={{ gap: 4 }}>
                  {MEDIUM_PRESETS.map((p) => (
                    <button
                      key={p.id}
                      type="button"
                      className={`ibtn sm${Math.abs(state.epsR - p.epsR) < 0.15 ? ' pri' : ''}`}
                      onClick={() => onChange({ mediumOn: true, epsR: p.epsR })}
                    >
                      {p.name.split(' ')[0]}
                    </button>
                  ))}
                </div>
              </>
            )}

            <label className="chk">
              <input
                type="checkbox"
                checked={state.showStructure}
                onChange={(e) => onChange({ showStructure: e.target.checked })}
              />
              叠加结构长度 ℓ（检验集总/分布）
            </label>
            {state.showStructure && (
              <div className="sl" data-tok="current">
                <label htmlFor="s1-ell"><i>ℓ</i>长度</label>
                <input
                  id="s1-ell"
                  type="range"
                  min={ellLogMin}
                  max={ellLogMax}
                  step={0.01}
                  value={ellLog}
                  style={{ ['--p' as string]: `${ellPct}%` }}
                  onChange={(e) => onChange({ ellM: Math.pow(10, parseFloat(e.target.value)) })}
                />
                <output>{formatLength(state.ellM, 3)}</output>
              </div>
            )}
          </div>

          <div className="grp">
            <div className="grp-t">计算读数</div>
            <div className="ro-list">
              <div className="ro">
                <span className="k">真空波长 λ₀</span>
                <span className="v c-geom">{formatLength(lam0, 5)}</span>
              </div>
              <div className="ro">
                <span className="k">介质波长 λd</span>
                <span className="v c-amp">{formatLength(lamD, 5)}</span>
                <span className="s">λd/4 = {formatLength(lamD / 4, 4)}</span>
              </div>
              <div className="ro">
                <span className="k">电尺寸 ℓ/λ</span>
                <span className="v">{eSize < 0.01 ? eSize.toExponential(2) : eSize.toFixed(3)}</span>
                <span className="s">两端相位差 Δφ = {dPhi < 0.1 ? dPhi.toExponential(2) : dPhi.toFixed(1)}°</span>
              </div>
              <div className="ro">
                <span className="k">体制判定</span>
                <span className="v">
                  <span className={`tag-badge ${regime === 'lumped' ? 'ok' : regime === 'resonant' ? 'geom' : ''}`}>
                    {regimeLabelZh(regime)}
                  </span>
                </span>
              </div>
            </div>
          </div>
        </div>
      </div>

      <div className="sb-foot">
        <span>所属波段：<b>{itu.code} ({itu.nameZh})</b>{ieee ? ` · IEEE ${ieee.code} 波段` : ''} · {itu.services}</span>
        <span style={{ flex: 1 }} />
        <button
          type="button"
          className="ibtn sm ghost"
          onClick={() => onChange({ freqHz: 50, mediumOn: false, showStructure: true, ellM: 5_000_000 })}
        >
          实验：50 Hz 中国 5000 km 电网
        </button>
        <button
          type="button"
          className="ibtn sm ghost"
          onClick={() => onChange({ freqHz: 5e9, mediumOn: false, showStructure: true, ellM: 0.1 })}
        >
          实验：5 GHz 的 10 cm 电路板
        </button>
      </div>
    </div>
      </MathProse>
  );
}
