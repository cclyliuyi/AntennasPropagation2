import { useMemo } from 'react';
import { RotateCcw } from 'lucide-react';
import { coaxCommonModePattern, solveFoldedDipole } from '../../kernel/wire/index.ts';
import { ModelValidityBadge } from './ModelValidityBadge.tsx';
import { WireScene, type WireSegment3D } from './WireScene.tsx';
import { MathProse } from '../RichText.tsx';

export interface S4State {
  tab: 'modes' | 'balun';
  mode: 'both' | 'tl' | 'antenna';
  L: number;
  sLambda: number;
  radiusRatio: number; // a2 / a1
  icmRatio: number;
  feedLenLambda: number;
  feedAngleDeg: number;
}

interface S4FoldedBalunProps {
  state: S4State;
  onChange: (next: Partial<S4State>) => void;
  onJumpToLineage?: () => void;
}

const BALUN_CARDS = [
  {
    id: 'sleeve',
    title: 'λ/4 扼流套筒巴伦 (1:1)',
    ratio: '1:1 电流型',
    principle: '在同轴外皮套一段 λ/4 末端短路金属筒，开口端呈高阻抗（≈∞），阻断外皮共模电流。',
    useCase: 'VHF / UHF 窄带半波振子、单频段测控天线',
  },
  {
    id: 'uhalf',
    title: '半波 U 形同轴巴伦 (4:1)',
    ratio: '4:1 电压/阻抗型',
    principle: '用一段电长度 λ/2 的同轴线将信号反相 180° 接到另一臂，同时把 300 Ω 折合振子变换到 75 Ω。',
    useCase: 'FM / TV 折合振子、八木折合有源单元',
  },
  {
    id: 'ferrite',
    title: '铁氧体磁环电流巴伦 (1:1)',
    ratio: '1:1 宽带电流型',
    principle: '同轴线绕在铁氧体磁环上：差模磁场抵消无损通过，共模呈现高感抗（> 500 Ω）扼杀外皮电流。',
    useCase: '短波宽带振子、对数周期天线、便携实验',
  },
];

/**
 * S4: Folded Dipole Mode Decomposition & Coaxial Common-Mode / Balun Sandbox (Spec §8 S4).
 */
export function S4FoldedBalun({ state, onChange, onJumpToLineage }: S4FoldedBalunProps) {
  const { tab, mode, L, sLambda, radiusRatio, icmRatio, feedLenLambda, feedAngleDeg } = state;

  const foldedRes = useMemo(
    () =>
      solveFoldedDipole({
        lLambda: L,
        sLambda,
        a1Lambda: 1e-3,
        radiusRatio,
        useEquivalentRadius: false,
      }),
    [L, sLambda, radiusRatio],
  );

  // Build 3D segments for folded dipole mode visualization
  const foldedSegments3D = useMemo<WireSegment3D[]>(() => {
    const halfZ = Math.max(0.25, L) * 1.1;
    const dx = Math.max(0.12, sLambda * 6);
    const nPts = 21;
    const leftProfile: number[] = [];
    const rightProfile: number[] = [];

    // Relative TL vs antenna visual amplitudes
    const kl = Math.PI * L;
    const nearHalf = Math.abs(Math.cos(kl)) < 0.04;
    const tlWeight = mode === 'antenna' ? 0 : nearHalf ? (mode === 'tl' ? 0.15 : 0) : mode === 'tl' ? 0.9 : 0.35;
    const antWeight = mode === 'tl' ? 0 : 0.85;
    const c = foldedRes.cRatio;
    const ant1 = antWeight * (1 / (1 + c));
    const ant2 = antWeight * (c / (1 + c));

    for (let i = 0; i < nPts; i++) {
      const u = -1 + (2 * i) / (nPts - 1);
      const envAnt = Math.sin(kl * (1 - Math.abs(u)));
      const envTl = Math.cos(kl * Math.abs(u)); // standing wave on shorted stub
      leftProfile.push(ant1 * envAnt * 1.8 + tlWeight * envTl);
      rightProfile.push(ant2 * envAnt * 1.8 - tlWeight * envTl);
    }

    const r1 = 0.022;
    const r2 = Math.max(0.012, Math.min(0.045, 0.022 * Math.sqrt(radiusRatio)));
    return [
      {
        points: [
          [-dx, 0, -halfZ],
          [-dx, 0, halfZ],
        ],
        radius: r1,
        color: '#2a3342',
        feedAt: 'center',
        currentProfile: leftProfile,
      },
      {
        points: [
          [dx, 0, -halfZ],
          [dx, 0, halfZ],
        ],
        radius: r2,
        color: '#3c5a78',
        currentProfile: rightProfile,
      },
      {
        points: [
          [-dx, 0, halfZ],
          [dx, 0, halfZ],
        ],
        radius: 0.018,
        color: '#2a3342',
      },
      {
        points: [
          [-dx, 0, -halfZ],
          [dx, 0, -halfZ],
        ],
        radius: 0.018,
        color: '#2a3342',
      },
    ];
  }, [L, sLambda, radiusRatio, mode, foldedRes.cRatio]);

  // Coax common-mode distortion polar cut
  const cmPattern = useMemo(
    () =>
      coaxCommonModePattern({
        lLambda: 0.5,
        icmRatio,
        feedLenLambda,
        feedAngleDeg,
      }),
    [icmRatio, feedLenLambda, feedAngleDeg],
  );

  // 3D segments for coax + dipole tab
  const balunSegments3D = useMemo<WireSegment3D[]>(() => {
    const beta = (feedAngleDeg * Math.PI) / 180;
    const fx = Math.sin(beta) * feedLenLambda * 1.4;
    const fz = Math.cos(beta) * feedLenLambda * 1.4;
    const dipProf = Array.from({ length: 19 }, (_, i) => {
      const u = -1 + (2 * i) / 18;
      return Math.sin(0.5 * Math.PI * (1 - Math.abs(u)));
    });
    const cmProf = Array.from({ length: 15 }, () => icmRatio * 0.9);
    return [
      {
        points: [
          [0, 0, -0.58],
          [0, 0, 0.58],
        ],
        radius: 0.022,
        color: '#2a3342',
        feedAt: 'center',
        currentProfile: dipProf,
      },
      {
        points: [
          [0, 0, 0],
          [fx, 0, fz],
        ],
        radius: 0.028,
        color: '#8f6b43',
        currentProfile: icmRatio > 0.02 ? cmProf : undefined,
      },
    ];
  }, [icmRatio, feedLenLambda, feedAngleDeg]);

  const cmPolys = useMemo(() => {
    const R = 96;
    const idealPts: string[] = [];
    const combPts: string[] = [];
    for (const p of cmPattern) {
      const rad = (p.thetaDeg * Math.PI) / 180;
      const ri = p.dipoleOnly * R;
      const rc = p.combined * R;
      idealPts.push(`${(ri * Math.sin(rad)).toFixed(1)},${(-ri * Math.cos(rad)).toFixed(1)}`);
      combPts.push(`${(rc * Math.sin(rad)).toFixed(1)},${(-rc * Math.cos(rad)).toFixed(1)}`);
    }
    return { ideal: idealPts.join(' '), combined: combPts.join(' ') };
  }, [cmPattern]);

  return (
    <MathProse>
    <div className="sbx" id="S4">
      <div className="sbx-h">
        <span className="tag">S4</span>
        <strong>折合振子模式分解与巴伦实验室</strong>
        <span style={{ flex: 1 }} />
        {tab === 'modes' ? (
          <ModelValidityBadge
            modelValid={foldedRes.modelValid}
            shapeLabel="折合振子"
            onJumpToLineage={onJumpToLineage}
          />
        ) : (
          <ModelValidityBadge
            modelValid={true}
            label="简化模型：仅用于展示共模电流的方向图后果"
            scopeNote="将半波振子远场与同轴馈线外皮均匀共模电流 I_cm 的辐射场相干叠加，用于直观展示不加巴伦时方向图零点消失与畸变的物理后果；实际外皮电流呈驻波并受手持/接地影响。"
            shapeLabel="同轴馈电"
            onJumpToLineage={onJumpToLineage}
          />
        )}
      </div>

      <div className="sbx-b" style={{ display: 'grid', gap: 14 }}>
        {/* Top tab bar */}
        <div className="row" style={{ gap: 8, flexWrap: 'wrap' }}>
          <div className="seg" role="tablist" aria-label="S4 功能标签页">
            <button
              type="button"
              role="tab"
              aria-selected={tab === 'modes'}
              aria-pressed={tab === 'modes'}
              onClick={() => onChange({ tab: 'modes' })}
            >
              ① 折合振子模式分解
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={tab === 'balun'}
              aria-pressed={tab === 'balun'}
              onClick={() => onChange({ tab: 'balun' })}
            >
              ② 共模电流与巴伦
            </button>
          </div>
          <span style={{ flex: 1 }} />
          <button
            type="button"
            className="ibtn sm ghost"
            onClick={() =>
              onChange({
                mode: 'both',
                L: 0.4775,
                sLambda: 0.02,
                radiusRatio: 1,
                icmRatio: 0.45,
                feedLenLambda: 0.5,
                feedAngleDeg: 90,
              })
            }
          >
            <RotateCcw size={12} /> 重置
          </button>
        </div>

        {tab === 'modes' ? (
          <>
            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'minmax(250px, 1.1fr) minmax(260px, 1.15fr)',
                gap: 12,
                alignItems: 'stretch',
              }}
            >
              {/* Left: 3D folded dipole */}
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                <WireScene
                  segments={foldedSegments3D}
                  height={232}
                  cameraPos={[1.55, 0.55, 1.85]}
                  svgFallbackTitle="折合振子三维结构"
                />
                <div className="seg" role="group" aria-label="折合振子模式切换" style={{ justifyContent: 'center' }}>
                  {([
                    ['tl', '传输线模 (+V/2, −V/2)'],
                    ['antenna', '天线模 (+V/2, +V/2)'],
                    ['both', '叠加总激励 (V, 0)'],
                  ] as const).map(([val, lbl]) => (
                    <button key={val} type="button" aria-pressed={mode === val} onClick={() => onChange({ mode: val })}>
                      {lbl}
                    </button>
                  ))}
                </div>
              </div>

              {/* Right: Mode decomposition schematic + step-up explanation */}
              <div
                style={{
                  background: 'var(--c-panel)',
                  border: '1px solid var(--c-rule)',
                  borderRadius: 8,
                  padding: 12,
                  display: 'flex',
                  flexDirection: 'column',
                  justifyContent: 'space-between',
                  gap: 10,
                }}
              >
                <div style={{ fontSize: 11.5, fontFamily: 'var(--f-mono)', color: 'var(--c-ink2)', display: 'flex', justifyContent: 'space-between' }}>
                  <span>等效电压拆解与电流分配</span>
                  <b style={{ color: 'var(--c-beam)' }}>变换比 (1+c)² = {foldedRes.stepUpRatio.toFixed(2)}×</b>
                </div>

                <svg width="100%" height={154} viewBox="0 0 340 154">
                  {/* Three mini folded dipoles: Total = TL + Antenna */}
                  {[
                    { x: 46, title: '总激励', lLbl: 'V', rLbl: '0', active: mode === 'both', lDir: 1, rDir: 1 },
                    { x: 162, title: '传输线模', lLbl: '+V/2', rLbl: '−V/2', active: mode === 'tl', lDir: 1, rDir: -1 },
                    { x: 274, title: '天线模', lLbl: '+V/2', rLbl: '+V/2', active: mode === 'antenna', lDir: 1, rDir: 1 },
                  ].map((item, idx) => (
                    <g key={item.title} opacity={mode === 'both' || item.active ? 1 : 0.35}>
                      <rect
                        x={item.x - 38}
                        y={6}
                        width={76}
                        height={138}
                        rx={6}
                        fill={item.active ? 'color-mix(in srgb, var(--c-beam) 10%, var(--c-sunk))' : 'var(--c-sunk)'}
                        stroke={item.active ? 'var(--c-beam)' : 'var(--c-rule)'}
                        strokeWidth={item.active ? 1.8 : 1}
                      />
                      <text x={item.x} y={22} textAnchor="middle" fontSize={10.5} fontWeight={700} fill="var(--c-ink)" fontFamily="var(--f-ui)">
                        {item.title}
                      </text>
                      {/* Loop outline */}
                      <rect x={item.x - 16} y={34} width={32} height={84} rx={3} fill="none" stroke="var(--c-ink)" strokeWidth={2.5} />
                      {/* Feed dots */}
                      <circle cx={item.x - 16} cy={76} r={3.5} fill="var(--c-current)" />
                      {idx > 0 && <circle cx={item.x + 16} cy={76} r={3.5} fill={item.rDir > 0 ? 'var(--c-current)' : 'var(--c-beam)'} />}
                      {/* Labels */}
                      <text x={item.x - 24} y={79} textAnchor="end" fontSize={8.5} fill="var(--c-current)" fontFamily="var(--f-mono)">{item.lLbl}</text>
                      <text x={item.x + 22} y={79} textAnchor="start" fontSize={8.5} fill="var(--c-beam)" fontFamily="var(--f-mono)">{item.rLbl}</text>
                      {/* Current direction arrows */}
                      <text x={item.x - 16} y={56} textAnchor="middle" fontSize={11} fill="var(--c-current)">↑</text>
                      <text x={item.x + 16} y={56} textAnchor="middle" fontSize={11} fill={item.rDir > 0 ? 'var(--c-current)' : 'var(--c-beam)'}>
                        {item.rDir > 0 ? '↑' : '↓'}
                      </text>
                      <text x={item.x} y={134} textAnchor="middle" fontSize={9} fill="var(--c-ink3)" fontFamily="var(--f-mono)">
                        {idx === 0 ? `Z_in` : idx === 1 ? (Math.abs(L - 0.5) < 0.005 ? 'I_t≈0 开路' : '末端短路') : `I_a2/I_a1=${foldedRes.cRatio.toFixed(2)}`}
                      </text>
                    </g>
                  ))}
                  <text x={104} y={78} textAnchor="middle" fontSize={16} fontWeight={700} fill="var(--c-ink2)">=</text>
                  <text x={218} y={78} textAnchor="middle" fontSize={16} fontWeight={700} fill="var(--c-ink2)">+</text>
                </svg>

                <div style={{ fontSize: 12, color: 'var(--c-ink2)', lineHeight: '19px' }}>
                  {Math.abs(L - 0.5) < 0.004
                    ? '恰为半波长时，传输线模呈 λ/4 短路枝节开路（Z_t → j∞，I_t = 0），端口阻抗精确满足 Z_in = (1+c)² Z_d。'
                    : '偏离半波长时，传输线模电抗 Z_t 与天线模电抗变化方向相反，并联后产生部分电抗抵消，带宽略宽于普通单根振子。'}
                </div>
              </div>
            </div>

            {/* Sliders for Tab 1 */}
            <div className="ctrls" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: 10 }}>
              <label className="sl" data-tok="geom">
                <span className="lb">
                  <span>折合全长 L / λ</span>
                  <b className="num">{L.toFixed(4)} λ</b>
                </span>
                <input
                  type="range"
                  min={0.4}
                  max={0.55}
                  step={0.0005}
                  value={L}
                  onChange={(e) => onChange({ L: parseFloat(e.target.value) })}
                />
              </label>
              <label className="sl">
                <span className="lb">
                  <span>双线间距 s / λ</span>
                  <b className="num">{sLambda.toFixed(3)} λ (Z₀={foldedRes.z0Line.toFixed(0)}Ω)</b>
                </span>
                <input
                  type="range"
                  min={0.005}
                  max={0.05}
                  step={0.001}
                  value={sLambda}
                  onChange={(e) => onChange({ sLambda: parseFloat(e.target.value) })}
                />
              </label>
              <label className="sl" data-tok="beam">
                <span className="lb">
                  <span>两线半径比 a₂ / a₁</span>
                  <b className="num">{radiusRatio.toFixed(2)}× (c={foldedRes.cRatio.toFixed(2)})</b>
                </span>
                <input
                  type="range"
                  min={0.2}
                  max={5.0}
                  step={0.05}
                  value={radiusRatio}
                  onChange={(e) => onChange({ radiusRatio: parseFloat(e.target.value) })}
                />
              </label>
            </div>

            {/* Readouts */}
            <div className="readouts">
              <div className="ro">
                <div className="k">单振子天线模 Z_d</div>
                <div className="v num">
                  {foldedRes.zd.re.toFixed(2)} {foldedRes.zd.im >= 0 ? '+' : '−'} j{Math.abs(foldedRes.zd.im).toFixed(2)} Ω
                </div>
              </div>
              <div className="ro">
                <div className="k">传输线模枝节 Z_t</div>
                <div className="v num">
                  {Number.isFinite(foldedRes.zt.im)
                    ? `${foldedRes.zt.im >= 0 ? '+j' : '−j'}${Math.abs(foldedRes.zt.im).toFixed(1)} Ω`
                    : 'j∞ (开路)'}
                </div>
              </div>
              <div className="ro">
                <div className="k">阻抗变换比 (1+c)²</div>
                <div className="v num">{foldedRes.stepUpRatio.toFixed(2)}×</div>
              </div>
              <div className="ro">
                <div className="k">折合输入阻抗 Z_in</div>
                <div className="v num">
                  {foldedRes.zin.re.toFixed(1)} {foldedRes.zin.im >= 0 ? '+' : '−'} j{Math.abs(foldedRes.zin.im).toFixed(1)} Ω
                </div>
              </div>
              <div className="ro">
                <div className="k">对 300 Ω 双线 VSWR</div>
                <div className="v num">
                  {foldedRes.vswr300 < 99 ? foldedRes.vswr300.toFixed(3) : '>99'}
                </div>
              </div>
            </div>
          </>
        ) : (
          <>
            {/* Tab 2: Coaxial Common-Mode Current & Balun Gallery */}
            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'minmax(250px, 1fr) minmax(260px, 1.1fr)',
                gap: 12,
                alignItems: 'stretch',
              }}
            >
              <WireScene
                segments={balunSegments3D}
                height={232}
                cameraPos={[1.5, 0.85, 1.9]}
                svgFallbackTitle="同轴馈线与对称振子"
              />

              <div
                style={{
                  background: 'var(--c-panel)',
                  border: '1px solid var(--c-rule)',
                  borderRadius: 8,
                  padding: 10,
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                }}
              >
                <div style={{ fontSize: 11, fontFamily: 'var(--f-mono)', color: 'var(--c-ink2)', width: '100%', display: 'flex', justifyContent: 'space-between' }}>
                  <span>E 面方向图畸变（虚线=理想 / 实线=含共模）</span>
                  <span style={{ color: icmRatio > 0.1 ? 'var(--c-warn)' : 'var(--c-beam)' }}>
                    I_cm/I_in = {(icmRatio * 100).toFixed(0)}%
                  </span>
                </div>
                <svg width={210} height={206} viewBox="-105 -103 210 206">
                  {[0.33, 0.67, 1].map((f) => (
                    <circle key={f} cx={0} cy={0} r={f * 96} fill="none" stroke="var(--c-rule)" strokeDasharray={f < 1 ? '3 3' : undefined} />
                  ))}
                  <line x1={-100} y1={0} x2={100} y2={0} stroke="var(--c-rule2)" />
                  <line x1={0} y1={-100} x2={0} y2={100} stroke="var(--c-rule2)" />
                  <polygon points={cmPolys.ideal} fill="none" stroke="var(--c-approx)" strokeWidth={1.6} strokeDasharray="4 3" />
                  <polygon
                    points={cmPolys.combined}
                    fill="color-mix(in srgb, var(--c-current) 18%, transparent)"
                    stroke="var(--c-current)"
                    strokeWidth={2.2}
                  />
                  <text x={4} y={-92} fontSize={8.5} fill="var(--c-ink3)" fontFamily="var(--f-mono)">0° (轴向零点区)</text>
                </svg>
              </div>
            </div>

            <div className="ctrls" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(190px, 1fr))', gap: 10 }}>
              <label className="sl" data-tok="current">
                <span className="lb"><span>外皮共模电流比 I_cm / I_in</span><b className="num">{icmRatio.toFixed(2)}</b></span>
                <input
                  type="range"
                  min={0}
                  max={1}
                  step={0.02}
                  value={icmRatio}
                  onChange={(e) => onChange({ icmRatio: parseFloat(e.target.value) })}
                />
              </label>
              <label className="sl" data-tok="geom">
                <span className="lb"><span>馈线外皮有效长度 ℓ_f / λ</span><b className="num">{feedLenLambda.toFixed(2)} λ</b></span>
                <input
                  type="range"
                  min={0.1}
                  max={1.0}
                  step={0.02}
                  value={feedLenLambda}
                  onChange={(e) => onChange({ feedLenLambda: parseFloat(e.target.value) })}
                />
              </label>
              <label className="sl">
                <span className="lb"><span>馈线与振子夹角</span><b className="num">{feedAngleDeg.toFixed(0)}°</b></span>
                <input
                  type="range"
                  min={30}
                  max={150}
                  step={5}
                  value={feedAngleDeg}
                  onChange={(e) => onChange({ feedAngleDeg: parseInt(e.target.value, 10) })}
                />
              </label>
            </div>

            {/* 3 Balun Architecture Cards (labeled "示意") */}
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))', gap: 10 }}>
              {BALUN_CARDS.map((card) => (
                <div
                  key={card.id}
                  style={{
                    background: 'var(--c-sunk)',
                    border: '1px solid var(--c-rule)',
                    borderRadius: 8,
                    padding: '10px 12px',
                    display: 'grid',
                    gap: 6,
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 6 }}>
                    <strong style={{ fontSize: 13 }}>{card.title}</strong>
                    <span
                      style={{
                        fontSize: 10,
                        fontFamily: 'var(--f-mono)',
                        padding: '1px 6px',
                        borderRadius: 4,
                        background: 'var(--c-panel)',
                        border: '1px solid var(--c-rule2)',
                        color: 'var(--c-ink3)',
                      }}
                    >
                      示意
                    </span>
                  </div>
                  <div style={{ fontSize: 11, fontFamily: 'var(--f-mono)', color: 'var(--c-beam)' }}>{card.ratio}</div>
                  <p style={{ margin: 0, fontSize: 12, color: 'var(--c-ink2)', lineHeight: '18px' }}>{card.principle}</p>
                  <div style={{ fontSize: 11, color: 'var(--c-ink3)' }}>典型应用：{card.useCase}</div>
                </div>
              ))}
            </div>
          </>
        )}
      </div>
    </div>
      </MathProse>
  );
}
