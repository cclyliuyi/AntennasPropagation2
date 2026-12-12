import { useEffect, useMemo, useState } from 'react';
import { Database, Layers, RotateCcw, ChevronDown, ChevronUp } from 'lucide-react';
import {
  specificRain,
  slantRainAttenuation,
  outageFromPercent,
  type RainPolarization,
} from '../../kernel/propAtmo/index';
import { MathProse } from '../RichText.tsx';
import { HardwareSpecimenStrip } from '../HardwareSpecimenStrip.tsx';
import { SANDBOX_HARDWARE } from '../../data/hardwareRealismCatalog.ts';

export interface S3ExternalPreset {
  seq: number;
  fGhz?: number;
  r001?: number;
  elDeg?: number;
  latDeg?: number;
  hsKm?: number;
  h0Km?: number;
  pol?: RainPolarization;
  p?: number;
}

interface S3RainAttenuationProps {
  externalPreset?: S3ExternalPreset | null;
  onWriteBudget?: (payload: { rainDb: number; detail: string }) => void;
  onOpenProvenance?: () => void;
}

const CLIMATE_PRESETS = [
  { id: 'temperate', label: '温带 (R₀.₀₁=30, h₀=3.0)', r001: 30, h0Km: 3.0, latDeg: 45 },
  { id: 'subtropical', label: '亚热带 (R₀.₀₁=50, h₀=4.5)', r001: 50, h0Km: 4.5, latDeg: 31 },
  { id: 'tropical', label: '热带 (R₀.₀₁=95, h₀=5.0)', r001: 95, h0Km: 5.0, latDeg: 20 },
] as const;

export function S3RainAttenuation({
  externalPreset,
  onWriteBudget,
  onOpenProvenance,
}: S3RainAttenuationProps) {
  const [fGhz, setFGhz] = useState(12);
  const [pol, setPol] = useState<RainPolarization>('C');
  const [r001, setR001] = useState(50);
  const [elDeg, setElDeg] = useState(40);
  const [latDeg, setLatDeg] = useState(31);
  const [hsKm, setHsKm] = useState(0);
  const [h0Km, setH0Km] = useState(4.5);
  const [pLog, setPLog] = useState(-2); // p = 10^pLog (%): -3 -> 0.001%, -2 -> 0.01%, 0 -> 1%
  const [expandedStep, setExpandedStep] = useState<string | null>('LE');
  const [toast, setToast] = useState<string | null>(null);

  useEffect(() => {
    if (!externalPreset) return;
    if (typeof externalPreset.fGhz === 'number') setFGhz(externalPreset.fGhz);
    if (typeof externalPreset.r001 === 'number') setR001(externalPreset.r001);
    if (typeof externalPreset.elDeg === 'number') setElDeg(externalPreset.elDeg);
    if (typeof externalPreset.latDeg === 'number') setLatDeg(externalPreset.latDeg);
    if (typeof externalPreset.hsKm === 'number') setHsKm(externalPreset.hsKm);
    if (typeof externalPreset.h0Km === 'number') setH0Km(externalPreset.h0Km);
    if (externalPreset.pol) setPol(externalPreset.pol);
    if (typeof externalPreset.p === 'number') setPLog(Math.log10(Math.max(0.001, Math.min(5, externalPreset.p))));
  }, [externalPreset]);

  const pVal = Math.pow(10, pLog);
  const pCurveList = useMemo(() => {
    const arr: number[] = [];
    for (let i = 0; i <= 36; i++) {
      // 0.001% to 5%
      const lp = -3 + ((Math.log10(5) - -3) * i) / 36;
      arr.push(Math.pow(10, lp));
    }
    return arr;
  }, []);

  const res = useMemo(
    () =>
      slantRainAttenuation({
        fGhz,
        r001,
        elDeg,
        latDeg,
        hsKm,
        h0Km,
        pol,
        pList: [pVal, 0.01, 0.1, 1, ...pCurveList],
      }),
    [fGhz, r001, elDeg, latDeg, hsKm, h0Km, pol, pVal, pCurveList],
  );

  const apCurrent = res.Ap[String(pVal)] ?? res.A001;
  const outage = outageFromPercent(pVal);

  // γ_R - R curves (H / V / C) at current frequency (1..150 mm/h)
  const gammaCurves = useMemo(() => {
    const rs = [1, 2, 5, 10, 12.5, 25, 50, 75, 100, 150];
    return {
      H: rs.map((r) => ({ r, g: specificRain(fGhz, r, 'H', elDeg) })),
      V: rs.map((r) => ({ r, g: specificRain(fGhz, r, 'V', elDeg) })),
      C: rs.map((r) => ({ r, g: specificRain(fGhz, r, 'C', elDeg) })),
    };
  }, [fGhz, elDeg]);

  // Stepwise P.618 items
  const steps = [
    { key: 'coeff', sym: 'k_R, α_R', val: `${res.kR.toFixed(5)}, ${res.alphaR.toFixed(4)}`, unit: 'P.838-3', formula: '由水平与垂直拟合系数按仰角 θ_e 与极化倾角 τ 组合' },
    { key: 'gamma', sym: 'γ_R(R₀.₀₁)', val: res.gammaR.toFixed(3), unit: 'dB/km', formula: `γ_R = k_R · R₀.₀₁^α_R = ${res.kR.toFixed(5)} × ${r001}^${res.alphaR.toFixed(4)}` },
    { key: 'hR', sym: 'h_R', val: res.hR.toFixed(2), unit: 'km', formula: `雨顶高度 h_R = h₀ + 0.36 = ${h0Km.toFixed(2)} + 0.36 km` },
    { key: 'Ls', sym: 'L_s / L_G', val: `${res.Ls.toFixed(2)} / ${res.LG.toFixed(2)}`, unit: 'km', formula: `斜路径 L_s = (h_R − h_s)/sin θ_e，水平投影 L_G = L_s cos θ_e` },
    { key: 'r001', sym: 'r₀.₀₁ (水平)', val: res.r001.toFixed(4), unit: '缩减因子', formula: 'r₀.₀₁ = [1 + 0.78√(L_G γ_R / f) − 0.38(1 − e^{-2 L_G})]^{-1}' },
    { key: 'v001', sym: 'v₀.₀₁ (垂直)', val: res.v001.toFixed(4), unit: `ζ=${res.zetaDeg.toFixed(1)}°`, formula: '计入雨区垂直不均匀性与纬度 χ 修正的垂直调整因子' },
    { key: 'LE', sym: 'L_E (有效路径)', val: res.LE.toFixed(3), unit: 'km', formula: `L_E = L_R · v₀.₀₁ = ${res.LR.toFixed(3)} × ${res.v001.toFixed(4)}（明显短于几何路径 ${res.Ls.toFixed(2)} km）` },
    { key: 'A001', sym: 'A₀.₀₁ (仅衰减)', val: res.A001.toFixed(2), unit: 'dB', formula: `A₀.₀₁ = γ_R · L_E（对比朴素估计 γ_R·L_s = ${res.naiveDb.toFixed(2)} dB）` },
  ];

  // Top slant cross-section SVG
  const topW = 940;
  const topH = 188;
  const groundY = 158;
  const gx = 96;
  const hMaxKm = Math.max(6.2, res.hR + 1.1);
  const kmToY = (h: number) => groundY - (h / hMaxKm) * 126;
  const yHs = kmToY(hsKm);
  const yH0 = kmToY(h0Km);
  const yHR = kmToY(res.hR);
  const elRad = (elDeg * Math.PI) / 180;
  const dxRainPx = ((yHs - yHR) / Math.max(0.12, Math.tan(elRad))) * 0.75;
  const rainTopX = Math.min(topW - 140, gx + dxRainPx);
  const effFrac = Math.min(1.2, res.LE / Math.max(0.01, res.Ls));
  const effX = gx + (rainTopX - gx) * effFrac;
  const effY = yHs + (yHR - yHs) * effFrac;

  // Bottom-left γ_R-R log-log SVG
  const gW = 290;
  const gH = 210;
  const gMapX = (r: number) => 42 + ((Math.log10(r) - 0) / Math.log10(150)) * (gW - 56);
  const gMapY = (g: number) => {
    const lg = Math.log10(Math.max(1e-3, g));
    const frac = Math.max(0, Math.min(1, (lg - -2.5) / 4.2));
    return gH - 30 - frac * (gH - 46);
  };
  const gPath = (arr: Array<{ r: number; g: number }>) =>
    arr.map((pt, i) => `${i === 0 ? 'M' : 'L'} ${gMapX(pt.r).toFixed(1)} ${gMapY(pt.g).toFixed(1)}`).join(' ');

  // Bottom-right Exceedance Ap(p) SVG (p decreases right-to-left: 5% left -> 0.001% right, per Spec §4)
  const pW = 310;
  const pH = 210;
  const pMaxDb = Math.max(15, (res.Ap[String(pCurveList[0])] ?? res.A001) * 1.12);
  const pMapX = (p: number) => {
    const frac = (Math.log10(5) - Math.log10(p)) / (Math.log10(5) - -3);
    return 44 + Math.max(0, Math.min(1, frac)) * (pW - 58);
  };
  const pMapY = (a: number) => pH - 30 - Math.min(1, a / pMaxDb) * (pH - 46);
  const pPath = pCurveList
    .map((p, i) => `${i === 0 ? 'M' : 'L'} ${pMapX(p).toFixed(1)} ${pMapY(res.Ap[String(p)] ?? 0).toFixed(1)}`)
    .join(' ');

  return (
    <MathProse>
    <div className="sandbox" id="sandbox-S3">
      <div className="sb-h">
        <div className="sb-title">
          <span className="tag">S3</span>
          <span>雨衰计算台（ITU-R P.838-3 + P.618 逐步法 · 仅衰减）</span>
        </div>
        <div className="sb-acts">
          <span className="tag-badge" style={{ fontSize: 11, color: 'var(--c-approx)' }}>
            气候：示意预设（实际取 P.837/P.839）
          </span>
          {onOpenProvenance && (
            <button type="button" className="ibtn sm" onClick={onOpenProvenance}>
              <Database size={12} /> 数据来源
            </button>
          )}
          <button
            type="button"
            className="ibtn sm"
            onClick={() => {
              setFGhz(12);
              setPol('C');
              setR001(50);
              setElDeg(40);
              setLatDeg(31);
              setHsKm(0);
              setH0Km(4.5);
              setPLog(-2);
            }}
          >
            <RotateCcw size={12} /> 复位贯穿例
          </button>
        </div>
      </div>

      <HardwareSpecimenStrip
        specimen={SANDBOX_HARDWARE.S3RainAttenuation}
        variant="sandbox"
        liveStatus={`频点 ${fGhz.toFixed(1)} GHz · 仰角 ${elDeg}° · 0.01% 雨强 ${r001} mm/h · 极化 ${pol === 'C' ? '圆极化' : pol === 'H' ? '水平极化' : '垂直极化'}`}
      />

      {/* Climate presets & Polarization buttons */}
      <div
        style={{
          padding: '10px 16px',
          borderBottom: '1px solid var(--c-rule)',
          background: 'var(--c-sunk)',
          display: 'flex',
          alignItems: 'center',
          gap: 8,
          flexWrap: 'wrap',
        }}
      >
        <span style={{ fontSize: 12, color: 'var(--c-ink3)' }}>气候示意预设：</span>
        {CLIMATE_PRESETS.map((cp) => (
          <button
            key={cp.id}
            type="button"
            className={`ibtn sm${r001 === cp.r001 && h0Km === cp.h0Km ? ' active' : ''}`}
            onClick={() => {
              setR001(cp.r001);
              setH0Km(cp.h0Km);
              setLatDeg(cp.latDeg);
            }}
          >
            {cp.label}
          </button>
        ))}
        <span style={{ flex: 1 }} />
        <span style={{ fontSize: 12, color: 'var(--c-ink3)' }}>极化：</span>
        {(
          [
            { id: 'H', label: '水平 H' },
            { id: 'V', label: '垂直 V' },
            { id: 'C', label: '圆极化 C' },
          ] as const
        ).map((item) => (
          <button
            key={item.id}
            type="button"
            className={`ibtn sm${pol === item.id ? ' active' : ''}`}
            onClick={() => setPol(item.id)}
          >
            {item.label}
          </button>
        ))}
      </div>

      {/* Top 40%: Slant Path Geometry Cross-section */}
      <div style={{ padding: '8px 12px', borderBottom: '1px solid var(--c-rule)', background: 'var(--c-paper)' }}>
        <svg viewBox={`0 0 ${topW} ${topH}`} style={{ width: '100%', height: 'auto', display: 'block' }}>
          <defs>
            <pattern id="ch10-s3-rain" width="9" height="9" patternUnits="userSpaceOnUse" patternTransform="rotate(20)">
              <line x1="0" y1="0" x2="0" y2="9" stroke="var(--c-medium-2)" strokeWidth="1.5" strokeOpacity="0.5" />
            </pattern>
          </defs>
          {/* Ice crystal region above h_R */}
          <rect x="0" y="6" width={topW} height={Math.max(4, yHR - 6)} fill="var(--c-medium-4)" fillOpacity="0.06" />
          <text x="16" y="22" fontSize="11" fill="var(--c-ink3)">
            零度层上方：冰晶区（微波衰减极小，仅轻微去极化）
          </text>

          {/* Rain block below h_R */}
          <rect x={gx - 12} y={yHR} width={Math.max(120, rainTopX - gx + 90)} height={groundY - yHR} fill="url(#ch10-s3-rain)" stroke="var(--c-medium-2)" strokeOpacity="0.4" rx="4" />

          {/* h_R and h_0 horizontal dashed lines */}
          <line x1="0" y1={yHR} x2={topW} y2={yHR} stroke="var(--c-phase)" strokeWidth="1.3" strokeDasharray="6 3" />
          <text x={topW - 14} y={yHR - 5} textAnchor="end" fontSize="11" fill="var(--c-phase)" fontWeight="600" className="num">
            雨顶 h_R = h₀ + 0.36 = {res.hR.toFixed(2)} km
          </text>
          <line x1="0" y1={yH0} x2={topW} y2={yH0} stroke="var(--c-geom)" strokeWidth="1" strokeDasharray="3 4" />
          <text x={topW - 14} y={yH0 + 13} textAnchor="end" fontSize="10.5" fill="var(--c-geom)" className="num">
            零度层 h₀ = {h0Km.toFixed(1)} km
          </text>

          {/* Geometric slant path L_s */}
          <line x1={gx} y1={yHs} x2={rainTopX} y2={yHR} stroke="var(--c-ink3)" strokeWidth="2.5" strokeDasharray="5 4" />
          {/* Effective rain path L_E bold highlight */}
          <line x1={gx} y1={yHs} x2={effX} y2={effY} stroke="var(--c-phase)" strokeWidth="5.5" strokeLinecap="round" />
          {/* Extension to satellite */}
          <line
            x1={rainTopX}
            y1={yHR}
            x2={Math.min(topW - 24, rainTopX + 80 * Math.cos(elRad))}
            y2={Math.max(10, yHR - 80 * Math.sin(elRad))}
            stroke="var(--c-beam)"
            strokeWidth="2"
            strokeDasharray="4 3"
          />

          {/* Rulers callouts */}
          <text x={effX + 10} y={effY + 4} fontSize="11.5" fill="var(--c-phase)" fontWeight="700" className="num">
            有效路径 L_E = {res.LE.toFixed(2)} km
          </text>
          <text x={rainTopX + 10} y={yHR + 16} fontSize="11" fill="var(--c-ink2)" className="num">
            几何雨程 L_s = {res.Ls.toFixed(2)} km (水平 L_G = {res.LG.toFixed(2)} km)
          </text>

          {/* Ground line & terminal */}
          <rect x="0" y={groundY} width={topW} height={topH - groundY} fill="var(--c-sunk)" />
          <line x1="0" y1={groundY} x2={topW} y2={groundY} stroke="var(--c-ink2)" strokeWidth="1.4" />
          <circle cx={gx} cy={yHs} r="5" fill="var(--c-ink)" />
          <text x={gx} y={groundY + 18} textAnchor="middle" fontSize="11" fill="var(--c-ink2)" className="num">
            地面站 (h_s={hsKm.toFixed(1)} km, θ_e={elDeg}°)
          </text>
        </svg>
      </div>

      {/* Bottom 3-column grid: γ_R–R log-log | P.618 Stepwise Strip | Exceedance Curve Ap(p) */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'minmax(240px, 1fr) minmax(270px, 1.15fr) minmax(260px, 1fr)',
          gap: 0,
          borderBottom: '1px solid var(--c-rule)',
        }}
        className="ch10-s3-grid"
      >
        {/* Col 1: γ_R–R */}
        <div style={{ padding: '10px 10px 6px', borderRight: '1px solid var(--c-rule)', background: 'var(--c-paper)' }}>
          <div style={{ fontSize: 12, fontWeight: 600, color: 'var(--c-ink)', marginBottom: 4 }}>
            雨衰率 γ_R–R（{fGhz} GHz，H / V / C）
          </div>
          <svg viewBox={`0 0 ${gW} ${gH}`} style={{ width: '100%', height: 'auto', display: 'block' }}>
            {[0.01, 0.1, 1, 10, 50].map((g) => (
              <g key={g}>
                <line x1="42" y1={gMapY(g)} x2={gW - 14} y2={gMapY(g)} stroke="var(--c-rule)" strokeWidth="1" />
                <text x="37" y={gMapY(g) + 3} textAnchor="end" fontSize="9.5" fill="var(--c-ink3)" className="num">
                  {g}
                </text>
              </g>
            ))}
            {[1, 5, 10, 25, 50, 100].map((r) => (
              <g key={r}>
                <line x1={gMapX(r)} y1="14" x2={gMapX(r)} y2={gH - 30} stroke="var(--c-rule)" strokeWidth="1" strokeDasharray="2 3" />
                <text x={gMapX(r)} y={gH - 16} textAnchor="middle" fontSize="9.5" fill="var(--c-ink3)" className="num">
                  {r}
                </text>
              </g>
            ))}
            <path d={gPath(gammaCurves.H)} fill="none" stroke="var(--c-warn)" strokeWidth="2" />
            <path d={gPath(gammaCurves.C)} fill="none" stroke="var(--c-phase)" strokeWidth="2" strokeDasharray="4 2" />
            <path d={gPath(gammaCurves.V)} fill="none" stroke="var(--c-beam)" strokeWidth="2" />
            <circle cx={gMapX(r001)} cy={gMapY(res.gammaR)} r="4.5" fill="var(--c-phase)" stroke="var(--c-paper)" strokeWidth="1.5" />
            <text x={gW / 2 + 12} y={gH - 3} textAnchor="middle" fontSize="10" fill="var(--c-ink2)">
              雨强 R (mm/h) · 红 H / 紫 C / 蓝 V
            </text>
          </svg>
        </div>

        {/* Col 2: Clickable P.618 Stepwise Strip */}
        <div style={{ padding: '10px 12px', borderRight: '1px solid var(--c-rule)', background: 'var(--c-sunk)', display: 'flex', flexDirection: 'column', gap: 4 }}>
          <div style={{ fontSize: 12, fontWeight: 600, color: 'var(--c-ink)', marginBottom: 2 }}>
            ITU-R P.618 逐步法核验条（点击展开公式）
          </div>
          {steps.map((st) => {
            const open = expandedStep === st.key;
            return (
              <div
                key={st.key}
                style={{
                  background: 'var(--c-paper)',
                  border: `1px solid ${open ? 'var(--c-phase)' : 'var(--c-rule)'}`,
                  borderRadius: 5,
                  padding: '5px 8px',
                  fontSize: 11.5,
                }}
              >
                <button
                  type="button"
                  onClick={() => setExpandedStep(open ? null : st.key)}
                  style={{
                    width: '100%',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: 6,
                    background: 'none',
                    border: 'none',
                    padding: 0,
                    cursor: 'pointer',
                    color: 'var(--c-ink)',
                    fontFamily: 'inherit',
                  }}
                >
                  <span style={{ fontWeight: 600 }}>{st.sym}</span>
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                    <strong className="num" style={{ color: st.key === 'A001' || st.key === 'LE' ? 'var(--c-phase)' : 'var(--c-ink)' }}>
                      {st.val}
                    </strong>
                    <span style={{ fontSize: 10, color: 'var(--c-ink3)' }}>{st.unit}</span>
                    {open ? <ChevronUp size={12} /> : <ChevronDown size={12} />}
                  </span>
                </button>
                {open && (
                  <div style={{ marginTop: 4, paddingTop: 4, borderTop: '1px dashed var(--c-rule)', fontSize: 11, color: 'var(--c-ink2)', lineHeight: '16px' }}>
                    {st.formula}
                  </div>
                )}
              </div>
            );
          })}
        </div>

        {/* Col 3: Exceedance Curve Ap(p) */}
        <div style={{ padding: '10px 10px 6px', background: 'var(--c-paper)', display: 'flex', flexDirection: 'column', justifyContent: 'space-between' }}>
          <div>
            <div style={{ fontSize: 12, fontWeight: 600, color: 'var(--c-ink)', marginBottom: 4 }}>
              超越概率曲线 A_p（仅衰减，不含噪声温升）
            </div>
            <svg viewBox={`0 0 ${pW} ${pH}`} style={{ width: '100%', height: 'auto', display: 'block' }}>
              {[0, 0.25, 0.5, 0.75, 1].map((frac) => {
                const v = pMaxDb * frac;
                return (
                  <g key={frac}>
                    <line x1="44" y1={pMapY(v)} x2={pW - 14} y2={pMapY(v)} stroke="var(--c-rule)" strokeWidth="1" />
                    <text x="39" y={pMapY(v) + 3} textAnchor="end" fontSize="9.5" fill="var(--c-ink3)" className="num">
                      {v.toFixed(0)}
                    </text>
                  </g>
                );
              })}
              {[5, 1, 0.1, 0.01, 0.001].map((p) => (
                <g key={p}>
                  <line x1={pMapX(p)} y1="14" x2={pMapX(p)} y2={pH - 30} stroke="var(--c-rule)" strokeWidth="1" strokeDasharray="2 3" />
                  <text x={pMapX(p)} y={pH - 16} textAnchor="middle" fontSize="9" fill="var(--c-ink3)" className="num">
                    {p}%
                  </text>
                </g>
              ))}
              <path d={pPath} fill="none" stroke="var(--c-phase)" strokeWidth="2.4" />
              {/* Current p vertical line */}
              <line x1={pMapX(pVal)} y1="14" x2={pMapX(pVal)} y2={pH - 30} stroke="var(--c-warn)" strokeWidth="1.4" strokeDasharray="4 2" />
              <circle cx={pMapX(pVal)} cy={pMapY(apCurrent)} r="4.5" fill="var(--c-warn)" stroke="var(--c-paper)" strokeWidth="1.5" />
              <text x={pW / 2 + 12} y={pH - 3} textAnchor="middle" fontSize="10" fill="var(--c-ink2)">
                时间百分比 p（向右越苛刻：1% → 0.01%）
              </text>
            </svg>
          </div>
          {onWriteBudget && (
            <button
              type="button"
              className="ibtn sm"
              style={{ justifyContent: 'center', marginTop: 4 }}
              onClick={() => {
                onWriteBudget({
                  rainDb: apCurrent,
                  detail: `A_${pVal.toFixed(pVal < 0.05 ? 3 : 2)}% = ${apCurrent.toFixed(2)} dB（${fGhz} GHz, ${pol}, R₀.₀₁=${r001} mm/h 示意预设, θ_e=${elDeg}°, 仅衰减）`,
                });
                setToast(`已写入雨衰 −${apCurrent.toFixed(2)} dB (p=${pVal.toFixed(3)}%)`);
                setTimeout(() => setToast(null), 3000);
              }}
            >
              <Layers size={12} /> 写入雨衰 A_p 到瀑布图
            </button>
          )}
          {toast && <div style={{ fontSize: 11, color: 'var(--c-ok)', textAlign: 'center', marginTop: 3 }}>✓ {toast}</div>}
        </div>
      </div>

      {/* Parameter sliders */}
      <div className="ctrl-grid" style={{ padding: '12px 16px' }}>
        <label className="ctrl">
          <span>
            频率 f <strong className="num">{fGhz} GHz</strong>
          </span>
          <input type="range" min={4} max={80} step={1} value={fGhz} onChange={(e) => setFGhz(Number(e.target.value))} />
        </label>
        <label className="ctrl">
          <span>
            点雨强 R₀.₀₁ (示意) <strong className="num">{r001} mm/h</strong>
          </span>
          <input type="range" min={5} max={150} step={1} value={r001} onChange={(e) => setR001(Number(e.target.value))} />
        </label>
        <label className="ctrl">
          <span>
            仰角 θ_e <strong className="num">{elDeg}°</strong>
          </span>
          <input type="range" min={5} max={90} step={1} value={elDeg} onChange={(e) => setElDeg(Number(e.target.value))} />
        </label>
        <label className="ctrl">
          <span>
            时间百分比 p <strong className="num">{pVal < 0.05 ? pVal.toFixed(3) : pVal.toFixed(2)}%</strong>
          </span>
          <input type="range" min={-3} max={0.699} step={0.02} value={pLog} onChange={(e) => setPLog(Number(e.target.value))} />
        </label>
        <label className="ctrl">
          <span>
            零度层高度 h₀ <strong className="num">{h0Km.toFixed(1)} km</strong>
          </span>
          <input type="range" min={1} max={6} step={0.1} value={h0Km} onChange={(e) => setH0Km(Number(e.target.value))} />
        </label>
        <label className="ctrl">
          <span>
            站址纬度 φ <strong className="num">{latDeg}°</strong>
          </span>
          <input type="range" min={0} max={70} step={1} value={latDeg} onChange={(e) => setLatDeg(Number(e.target.value))} />
        </label>
      </div>

      {/* Readout strip obeying Iron Rule #2 (full disclosure of p, R_0.01, θ_e) & M5 contrast */}
      <div className="ro-grid" style={{ padding: '10px 16px 14px', borderTop: '1px solid var(--c-rule)' }}>
        <div className="ro">
          <div className="ro-l">当前超越雨衰 A_p（仅衰减）</div>
          <div className="ro-v num" style={{ color: 'var(--c-phase)' }}>
            {apCurrent.toFixed(2)} dB
          </div>
          <div className="ro-s">
            p={pVal < 0.05 ? pVal.toFixed(3) : pVal.toFixed(2)}% · R₀.₀₁={r001} mm/h (示意) · θ_e={elDeg}°
          </div>
        </div>
        <div className="ro">
          <div className="ro-l">对应全年超过时长</div>
          <div className="ro-v num">
            {outage.minutes >= 120 ? `${outage.hours.toFixed(2)} h` : `${outage.minutes.toFixed(1)} min`}
          </div>
          <div className="ro-s">可用度 {(100 - pVal).toFixed(pVal < 0.05 ? 3 : 2)}%（按 8766 h/年）</div>
        </div>
        <div className="ro">
          <div className="ro-l">M5 对照：朴素估计 γ_R · L_s</div>
          <div className="ro-v num" style={{ color: 'var(--c-warn)' }}>
            {res.naiveDb.toFixed(2)} dB
          </div>
          <div className="ro-s">
            比 P.618 A₀.₀₁ ({res.A001.toFixed(2)} dB) 高估 {((res.naiveDb / Math.max(0.01, res.A001) - 1) * 100).toFixed(0)}%
          </div>
        </div>
        <div className="ro">
          <div className="ro-l">常用三档速查（仅衰减）</div>
          <div className="ro-v num" style={{ fontSize: 13.5 }}>
            1%: {(res.Ap['1'] ?? 0).toFixed(2)} · 0.1%: {(res.Ap['0.1'] ?? 0).toFixed(2)} · 0.01%: {res.A001.toFixed(2)} dB
          </div>
          <div className="ro-s">下行链路务必再计入雨致噪声温升（见 S6）</div>
        </div>
      </div>
    </div>
      </MathProse>
  );
}
