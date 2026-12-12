import { useEffect, useMemo, useState } from 'react';
import { RotateCcw } from 'lucide-react';
import { twoAxisDepol, type DepolIncidentType } from '../../kernel/propAtmo/index';
import { MathProse } from '../RichText.tsx';

export interface S4ExternalPreset {
  seq: number;
  dADb?: number;
  dPhiDeg?: number;
  pol?: DepolIncidentType;
  tauDeg?: number;
}

interface S4DepolarizationProps {
  externalPreset?: S4ExternalPreset | null;
}

export function S4Depolarization({ externalPreset }: S4DepolarizationProps) {
  const [dADb, setDADb] = useState(1.0);
  const [dPhiDeg, setDPhiDeg] = useState(5.0);
  const [pol, setPol] = useState<DepolIncidentType>('rhcp');
  const [tauDeg, setTauDeg] = useState(10);

  useEffect(() => {
    if (!externalPreset) return;
    if (typeof externalPreset.dADb === 'number') setDADb(externalPreset.dADb);
    if (typeof externalPreset.dPhiDeg === 'number') setDPhiDeg(externalPreset.dPhiDeg);
    if (externalPreset.pol) setPol(externalPreset.pol);
    if (typeof externalPreset.tauDeg === 'number') setTauDeg(externalPreset.tauDeg);
  }, [externalPreset]);

  const res = useMemo(() => twoAxisDepol(dADb, dPhiDeg, pol, tauDeg), [dADb, dPhiDeg, pol, tauDeg]);
  const circRef = useMemo(() => twoAxisDepol(dADb, dPhiDeg, 'rhcp', 45), [dADb, dPhiDeg]);

  // Build polarization ellipse points for incident vs output wave
  const ellipsePaths = useMemo(() => {
    const cx = 110;
    const cy = 100;
    const R = 74;

    const buildEllipse = (exMag: number, eyMag: number, dPhase: number) => {
      const pts: string[] = [];
      const norm = Math.max(1e-6, Math.hypot(exMag, eyMag));
      for (let i = 0; i <= 72; i++) {
        const wt = (2 * Math.PI * i) / 72;
        const x = (exMag / norm) * Math.cos(wt);
        const y = (eyMag / norm) * Math.cos(wt + dPhase);
        pts.push(`${i === 0 ? 'M' : 'L'} ${(cx + x * R).toFixed(1)} ${(cy - y * R).toFixed(1)}`);
      }
      return pts.join(' ') + ' Z';
    };

    const incPath =
      pol === 'linear'
        ? buildEllipse(Math.cos((tauDeg * Math.PI) / 180), Math.sin((tauDeg * Math.PI) / 180), 0)
        : buildEllipse(Math.SQRT1_2, Math.SQRT1_2, pol === 'rhcp' ? -Math.PI / 2 : Math.PI / 2);

    const outPath = buildEllipse(
      res.outState.exMag,
      res.outState.eyMag,
      res.outState.deltaPhaseRad,
    );

    return { incPath, outPath };
  }, [pol, tauDeg, res]);

  const fmtXpd = (v: number) => (Number.isFinite(v) ? `${v.toFixed(2)} dB` : '∞（无交叉极化）');

  return (
    <MathProse>
    <div className="sandbox" id="sandbox-S4">
      <div className="sb-h">
        <div className="sb-title">
          <span className="tag">S4</span>
          <span>雨致去极化与 XPD 核验台（双轴各向异性雨滴模型）</span>
        </div>
        <div className="sb-acts">
          <button
            type="button"
            className="ibtn sm"
            onClick={() => {
              setDADb(1.0);
              setDPhiDeg(5.0);
              setPol('rhcp');
              setTauDeg(10);
            }}
          >
            <RotateCcw size={12} /> 复位
          </button>
        </div>
      </div>

      {/* Incident polarization switcher */}
      <div
        style={{
          padding: '8px 16px',
          borderBottom: '1px solid var(--c-rule)',
          background: 'var(--c-sunk)',
          display: 'flex',
          alignItems: 'center',
          gap: 8,
          flexWrap: 'wrap',
        }}
      >
        <span style={{ fontSize: 12, color: 'var(--c-ink3)' }}>入射极化：</span>
        {(
          [
            { id: 'rhcp', label: '右旋圆极化 (RHCP)' },
            { id: 'lhcp', label: '左旋圆极化 (LHCP)' },
            { id: 'linear', label: `线极化 (倾角 τ=${tauDeg}°)` },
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
        {pol === 'linear' && (
          <div style={{ display: 'inline-flex', gap: 4, marginLeft: 4 }}>
            {[0, 10, 45, 90].map((a) => (
              <button
                key={a}
                type="button"
                className={`ibtn sm${tauDeg === a ? ' active' : ''}`}
                onClick={() => setTauDeg(a)}
              >
                τ={a}°
              </button>
            ))}
          </div>
        )}
      </div>

      {/* 3-panel visual: Oblate Raindrop | Polarization Ellipse | Exact vs Approx Reconciliation */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'minmax(200px, 1fr) minmax(220px, 1.05fr) minmax(240px, 1.15fr)',
          gap: 0,
        }}
        className="ch10-s4-grid"
      >
        {/* Left: Oblate raindrop schematic */}
        <div style={{ padding: '12px', borderRight: '1px solid var(--c-rule)', background: 'var(--c-paper)', textAlign: 'center' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 4 }}>
            <span style={{ fontSize: 12, fontWeight: 600 }}>扁椭球雨滴主轴</span>
            <span className="tag-badge" style={{ fontSize: 10 }}>示意</span>
          </div>
          <svg viewBox="0 0 220 190" style={{ width: '100%', maxWidth: 230, height: 'auto', margin: '0 auto', display: 'block' }}>
            {/* Principal axes */}
            <line x1="22" y1="98" x2="198" y2="98" stroke="var(--c-warn)" strokeWidth="1.3" strokeDasharray="4 3" />
            <line x1="110" y1="22" x2="110" y2="174" stroke="var(--c-beam)" strokeWidth="1.3" strokeDasharray="4 3" />
            {/* Oblate raindrop shape (flatter bottom, rounded top) */}
            <path
              d="M 52 104 C 52 64, 80 54, 110 54 C 140 54, 168 64, 168 104 C 168 128, 142 134, 110 134 C 78 134, 52 128, 52 104 Z"
              fill="var(--c-medium-2)"
              fillOpacity="0.22"
              stroke="var(--c-beam)"
              strokeWidth="2"
            />
            {/* Incident E-field orientation vector */}
            {pol === 'linear' ? (
              <g>
                <line
                  x1={110 - 68 * Math.sin((tauDeg * Math.PI) / 180)}
                  y1={98 + 68 * Math.cos((tauDeg * Math.PI) / 180)}
                  x2={110 + 68 * Math.sin((tauDeg * Math.PI) / 180)}
                  y2={98 - 68 * Math.cos((tauDeg * Math.PI) / 180)}
                  stroke="var(--c-amp)"
                  strokeWidth="2.4"
                />
                <text x="116" y="34" fontSize="10.5" fill="var(--c-amp)" fontWeight="600">
                  入射 E (τ={tauDeg}°)
                </text>
              </g>
            ) : (
              <circle cx="110" cy="98" r="56" fill="none" stroke="var(--c-amp)" strokeWidth="1.8" strokeDasharray="5 3" />
            )}
            <text x="196" y="92" textAnchor="end" fontSize="10" fill="var(--c-warn)" fontWeight="600">
              长轴 T₂ (衰减大)
            </text>
            <text x="115" y="168" fontSize="10" fill="var(--c-beam)" fontWeight="600">
              短轴 T₁
            </text>
          </svg>
        </div>

        {/* Middle: Incident vs Output Polarization Ellipse */}
        <div style={{ padding: '12px', borderRight: '1px solid var(--c-rule)', background: 'var(--c-paper)', textAlign: 'center' }}>
          <div style={{ fontSize: 12, fontWeight: 600, marginBottom: 4 }}>
            入射（虚线）vs 出射（实线）极化椭圆
          </div>
          <svg viewBox="0 0 220 200" style={{ width: '100%', maxWidth: 230, height: 'auto', margin: '0 auto', display: 'block' }}>
            <line x1="20" y1="100" x2="200" y2="100" stroke="var(--c-rule)" strokeWidth="1" />
            <line x1="110" y1="16" x2="110" y2="184" stroke="var(--c-rule)" strokeWidth="1" />
            <circle cx="110" cy="100" r="74" fill="none" stroke="var(--c-rule)" strokeWidth="1" strokeDasharray="2 3" />
            {/* Incident ellipse */}
            <path d={ellipsePaths.incPath} fill="none" stroke="var(--c-ink3)" strokeWidth="1.8" strokeDasharray="5 4" />
            {/* Output ellipse */}
            <path d={ellipsePaths.outPath} fill="var(--c-phase)" fillOpacity="0.12" stroke="var(--c-phase)" strokeWidth="2.6" />
            <text x="110" y="194" textAnchor="middle" fontSize="10.5" fill="var(--c-ink2)" className="num">
              出射轴比 AR = {res.outState.axialRatioDb >= 59 ? '线极化' : `${res.outState.axialRatioDb.toFixed(2)} dB`}
            </text>
          </svg>
        </div>

        {/* Right: Reconciliation Card (A6) */}
        <div style={{ padding: '12px 14px', background: 'var(--c-sunk)', display: 'flex', flexDirection: 'column', justifyContent: 'space-between', gap: 10 }}>
          <div>
            <div style={{ fontSize: 12, fontWeight: 600, color: 'var(--c-ink)', marginBottom: 6 }}>
              XPD 精确式 vs 小量近似核验卡（A6）
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 6, fontSize: 12.5 }}>
              <div style={{ background: 'var(--c-paper)', padding: '8px 10px', borderRadius: 6, border: '1px solid var(--c-rule)' }}>
                <div style={{ fontSize: 11, color: 'var(--c-ink3)' }}>双轴精确式 XPD</div>
                <div className="num" style={{ fontSize: 20, fontWeight: 700, color: res.xpdExactDb < 20 ? 'var(--c-warn)' : 'var(--c-phase)' }}>
                  {fmtXpd(res.xpdExactDb)}
                </div>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', padding: '4px 2px' }}>
                <span style={{ color: 'var(--c-ink2)' }}>小量近似（|Δ|={res.deltaComplexMag.toFixed(4)}）：</span>
                <strong className="num">{fmtXpd(res.xpdApproxDb)}</strong>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', padding: '4px 2px' }}>
                <span style={{ color: 'var(--c-ink2)' }}>同极化附加损耗：</span>
                <strong className="num">{res.coLossDb.toFixed(2)} dB</strong>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', padding: '4px 2px' }}>
                <span style={{ color: 'var(--c-ink2)' }}>圆极化基准参考：</span>
                <strong className="num">{fmtXpd(circRef.xpdExactDb)}</strong>
              </div>
            </div>
          </div>

          <div
            style={{
              fontSize: 11.5,
              lineHeight: '17px',
              padding: '7px 9px',
              borderRadius: 6,
              background: res.xpdExactDb < 20 ? 'color-mix(in srgb, var(--c-warn) 12%, var(--c-paper))' : 'var(--c-paper)',
              border: '1px solid var(--c-rule)',
              color: 'var(--c-ink2)',
            }}
          >
            <strong>双极化频率复用等效 C/I：</strong>
            <span className="num">{fmtXpd(res.xpdExactDb)}</span>。
            {res.xpdExactDb < 20
              ? '已跌破 20 dB，两路正交极化信号开始出现明显同频串扰！'
              : '大于 20 dB，双极化复用隔离度仍可控。'}
          </div>
        </div>
      </div>

      {/* Sliders */}
      <div className="ctrl-grid" style={{ padding: '12px 16px', borderTop: '1px solid var(--c-rule)' }}>
        <label className="ctrl">
          <span>
            差分衰减 ΔA <strong className="num">{dADb.toFixed(2)} dB</strong>
          </span>
          <input type="range" min={0} max={5} step={0.1} value={dADb} onChange={(e) => setDADb(Number(e.target.value))} />
        </label>
        <label className="ctrl">
          <span>
            差分相移 Δφ <strong className="num">{dPhiDeg.toFixed(1)}°</strong>
          </span>
          <input type="range" min={0} max={40} step={0.5} value={dPhiDeg} onChange={(e) => setDPhiDeg(Number(e.target.value))} />
        </label>
        {pol === 'linear' && (
          <label className="ctrl">
            <span>
              入射极化倾角 τ <strong className="num">{tauDeg}°</strong>
            </span>
            <input type="range" min={0} max={90} step={1} value={tauDeg} onChange={(e) => setTauDeg(Number(e.target.value))} />
          </label>
        )}
      </div>
    </div>
      </MathProse>
  );
}
