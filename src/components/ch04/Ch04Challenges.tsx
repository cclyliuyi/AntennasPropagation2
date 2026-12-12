import { useMemo, useState } from 'react';
import { Award, CheckCircle2, Lightbulb, Trophy } from 'lucide-react';
import {
  checkChuPoint,
  dipoleZin,
  elevationPattern,
  gammaFromZ,
  kaFromMaxDim,
  solveYagi,
} from '../../kernel/wire/index.ts';
import { MathProse } from '../RichText.tsx';

/**
 * Chapter 4 Parameterized Engineering Challenges C1–C4 (Spec §11.3).
 * Real-time kernel-graded interactive engineering labs.
 */
export function Ch04Challenges() {
  const [activeTab, setActiveTab] = useState<'C1' | 'C2' | 'C3' | 'C4'>('C1');

  // C1: 一剪到位 (a=0.002λ, Z0=50Ω, |X_in| <= 1Ω)
  const [c1L, setC1L] = useState(0.5);
  const [c1Stops, setC1Stops] = useState(0);
  const [c1Submitted, setC1Submitted] = useState<number | null>(null);

  // C2: 仰角狙击 (Horizontal half-wave dipole: 20° >= -1 dB & 55° <= -15 dB)
  const [c2H, setC2H] = useState(0.5);
  const [c2Submitted, setC2Submitted] = useState<number | null>(null);

  // C3: 三根杆的极限 (3-el Yagi, boom <= 0.5λ, a=0.003λ, D >= 8.5 dBi & F/B >= 12 dB)
  const [c3Lr, setC3Lr] = useState(0.5);
  const [c3Xr, setC3Xr] = useState(-0.22);
  const [c3Ld, setC3Ld] = useState(0.475);
  const [c3Ldir, setC3Ldir] = useState(0.445);
  const [c3Xdir, setC3Xdir] = useState(0.22);
  const [c3Hint, setC3Hint] = useState(false);
  const [c3Submitted, setC3Submitted] = useState<number | null>(null);

  // C4: 口袋里的 433 (433.92 MHz, dim <= 5cm, BW >= 1.7 MHz = 0.39%, maximize eta_rad)
  const [c4DimCm, setC4DimCm] = useState(4.5);
  const [c4EtaPct, setC4EtaPct] = useState(75);
  const [c4Submitted, setC4Submitted] = useState<number | null>(null);

  // Live kernel metrics for C1
  const c1Res = useMemo(() => {
    const z = dipoleZin(c1L, 0.002);
    const g = gammaFromZ(z.rin, z.xin, 50);
    const pass = z.modelValid && Math.abs(z.xin) <= 1.0;
    const score = pass ? (c1Stops <= 3 ? 100 : c1Stops <= 6 ? 85 : 70) : 0;
    return { z, g, pass, score };
  }, [c1L, c1Stops]);

  // Live kernel metrics for C2
  const c2Res = useMemo(() => {
    const pat = elevationPattern('horizontal_halfwave', c2H, { surface: 'pec' });
    const s20 = pat.samples[20];
    const s55 = pat.samples[55];
    const ok20 = s20.db >= -1.0;
    const ok55 = s55.db <= -15.0;
    const score = ok20 && ok55 ? 100 : ok20 || ok55 ? 60 : 0;
    return { pat, db20: s20.db, db55: s55.db, ok20, ok55, score };
  }, [c2H]);

  // Live kernel metrics for C3
  const c3Res = useMemo(() => {
    const els = [
      { L: c3Lr, x: c3Xr, label: '反射器' },
      { L: c3Ld, x: 0, driven: true, label: '有源' },
      { L: c3Ldir, x: c3Xdir, label: '引向器' },
    ];
    const y = solveYagi(els, { aLambda: 0.003, z0: 50 });
    const boomOk = y.boomLambda <= 0.5005;
    const dOk = y.directivityDbi >= 8.5;
    const fbOk = y.fbDb >= 12.0;
    const pass = boomOk && dOk && fbOk;
    const clamp01 = (v: number) => Math.max(0, Math.min(1, v));
    const score = pass
      ? Math.round(70 + 15 * clamp01((y.fbDb - 12) / 6) + 15 * clamp01((y.zin.re - 15) / 20))
      : 0;
    return { y, boomOk, dOk, fbOk, pass, score };
  }, [c3Lr, c3Xr, c3Ld, c3Ldir, c3Xdir]);

  // Live kernel metrics for C4
  const c4Res = useMemo(() => {
    const ka = kaFromMaxDim(c4DimCm / 100, 433.92);
    const reqFbwPct = (1.7 / 433.92) * 100; // 0.3918%
    const eta = c4EtaPct / 100;
    const chk = checkChuPoint({ ka, targetFbwPct: reqFbwPct, etaRad: eta, vswr: 2.0, pol: 'linear' });
    const sizeOk = c4DimCm <= 5.0 + 1e-6;
    const bwOk = chk.currentEtaMaxFbwPct >= reqFbwPct;
    const pass = sizeOk && bwOk;
    const score = pass ? Math.round(70 + 30 * eta) : 0;
    return { ka, reqFbwPct, chk, sizeOk, bwOk, pass, score };
  }, [c4DimCm, c4EtaPct]);

  const scores = { C1: c1Submitted, C2: c2Submitted, C3: c3Submitted, C4: c4Submitted };
  const passedCount = Object.values(scores).filter((s) => s !== null && s >= 70).length;

  return (
    <MathProse>
    <div className="sbx" id="ch04-challenges">
      <div className="sbx-h">
        <Trophy size={15} style={{ color: 'var(--c-geom)' }} />
        <span className="tag">C1–C4</span>
        <strong>参数化工程设计练习（实时自动判分）</strong>
        <span style={{ flex: 1 }} />
        <span className="num" style={{ fontSize: 12, color: 'var(--c-ink2)' }}>
          已达标 {passedCount} / 4
        </span>
      </div>

      <div className="sbx-b" style={{ display: 'grid', gap: 14 }}>
        {/* Challenge selector tabs */}
        <div className="row" style={{ gap: 6, flexWrap: 'wrap' }}>
          {([
            ['C1', 'C1 · 一剪到位 (LO2)'],
            ['C2', 'C2 · 仰角狙击 (LO3)'],
            ['C3', 'C3 · 三根杆的极限 (LO5)'],
            ['C4', 'C4 · 口袋里的 433 (LO7)'],
          ] as const).map(([id, label]) => {
            const sc = scores[id];
            return (
              <button
                key={id}
                type="button"
                className={`ibtn sm${activeTab === id ? ' pri' : ''}`}
                onClick={() => setActiveTab(id)}
              >
                <span>{label}</span>
                {sc !== null && (
                  <span style={{ marginLeft: 4, fontWeight: 700, color: sc >= 70 ? 'var(--c-geom)' : 'var(--c-warn)' }}>
                    {sc}分
                  </span>
                )}
              </button>
            );
          })}
        </div>

        {/* C1 */}
        {activeTab === 'C1' && (
          <div style={{ display: 'grid', gap: 12 }}>
            <div style={{ fontSize: 13, color: 'var(--c-ink2)', lineHeight: '21px' }}>
              <b>任务要求：</b> 给定导线半径 <span className="num">a = 0.002λ</span>、馈线 <span className="num">Z₀ = 50 Ω</span>。请把对称振子修剪至谐振（满足{' '}
              <b className="num">|X_in| ≤ 1.0 Ω</b>）。拖动停顿 ≤ 3 次拿 100 分，≤ 6 次 85 分。
            </div>
            <label className="sl" data-tok="geom">
              <span className="lb">
                <span>修剪振子全长 L / λ（已停顿 {c1Stops} 次）</span>
                <b className="num">{c1L.toFixed(4)} λ</b>
              </span>
              <input
                type="range"
                min={0.44}
                max={0.51}
                step={0.0005}
                value={c1L}
                onChange={(e) => setC1L(parseFloat(e.target.value))}
                onPointerUp={() => setC1Stops((s) => s + 1)}
                onKeyUp={() => setC1Stops((s) => s + 1)}
              />
            </label>
            <div className="readouts">
              <div className="ro">
                <div className="k">当前输入阻抗 Z_in</div>
                <div className="v num">{c1Res.z.rin.toFixed(2)} {c1Res.z.xin >= 0 ? '+' : '−'} j{Math.abs(c1Res.z.xin).toFixed(2)} Ω</div>
              </div>
              <div className="ro">
                <div className="k">50 Ω 上 VSWR</div>
                <div className="v num">{c1Res.g.vswr.toFixed(3)}</div>
              </div>
              <div className="ro">
                <div className="k">谐振判定 (|X_in| ≤ 1 Ω)</div>
                <div className="v num" style={{ color: c1Res.pass ? 'var(--c-geom)' : 'var(--c-warn)' }}>
                  {c1Res.pass ? '达标 ✔' : `还差 ${Math.abs(c1Res.z.xin).toFixed(2)} Ω`}
                </div>
              </div>
            </div>
            <div className="row" style={{ gap: 8 }}>
              <button type="button" className="ibtn sm pri" onClick={() => setC1Submitted(c1Res.score)}>
                <Award size={13} /> 提交 C1 检验
              </button>
              {c1Submitted !== null && (
                <span style={{ fontSize: 12.5, fontWeight: 600, color: c1Submitted >= 70 ? 'var(--c-geom)' : 'var(--c-warn)' }}>
                  {c1Submitted >= 70
                    ? `达标得分：${c1Submitted} 分！a=0.002λ 时谐振长约 0.4737λ，50 Ω 上 VSWR ≈ ${c1Res.g.vswr.toFixed(2)}。`
                    : '尚未满足 |X_in| ≤ 1 Ω，继续微调 L/λ！'}
                </span>
              )}
            </div>
          </div>
        )}

        {/* C2 */}
        {activeTab === 'C2' && (
          <div style={{ display: 'grid', gap: 12 }}>
            <div style={{ fontSize: 13, color: 'var(--c-ink2)', lineHeight: '21px' }}>
              <b>任务要求：</b> 理想导电地上方的水平半波振子。调整架高 <code className="num">h/λ</code>，使{' '}
              <b className="num">20° 仰角场强 ≥ −1.0 dB</b>（对准通信目标），<b>同时</b>{' '}
              <b className="num">55° 仰角场强 ≤ −15.0 dB</b>（把干涉零点精准对准高仰角干扰源！）。
            </div>
            <label className="sl" data-tok="geom">
              <span className="lb"><span>架设高度 h / λ</span><b className="num">{c2H.toFixed(3)} λ</b></span>
              <input type="range" min={0.2} max={1.5} step={0.005} value={c2H} onChange={(e) => setC2H(parseFloat(e.target.value))} />
            </label>
            <div className="readouts">
              <div className="ro" style={{ borderColor: c2Res.ok20 ? 'var(--c-geom)' : undefined }}>
                <div className="k">20° 仰角场强 (目标 ≥ −1.0 dB)</div>
                <div className="v num" style={{ color: c2Res.ok20 ? 'var(--c-geom)' : 'var(--c-ink)' }}>
                  {c2Res.db20.toFixed(2)} dB {c2Res.ok20 ? '✔' : ''}
                </div>
              </div>
              <div className="ro" style={{ borderColor: c2Res.ok55 ? 'var(--c-geom)' : undefined }}>
                <div className="k">55° 仰角场强 (目标 ≤ −15.0 dB)</div>
                <div className="v num" style={{ color: c2Res.ok55 ? 'var(--c-geom)' : 'var(--c-ink)' }}>
                  {c2Res.db55.toFixed(2)} dB {c2Res.ok55 ? '✔' : ''}
                </div>
              </div>
              <div className="ro">
                <div className="k">当前第一零点仰角</div>
                <div className="v num">
                  {c2Res.pat.nullElevDeg.filter((d) => d > 0.1)[0]?.toFixed(1) ?? '无'}°
                </div>
              </div>
            </div>
            <div className="row" style={{ gap: 8 }}>
              <button type="button" className="ibtn sm pri" onClick={() => setC2Submitted(c2Res.score)}>
                <Award size={13} /> 提交 C2 检验
              </button>
              {c2Submitted !== null && (
                <span style={{ fontSize: 12.5, fontWeight: 600, color: c2Submitted === 100 ? 'var(--c-geom)' : 'var(--c-warn)' }}>
                  {c2Submitted === 100
                    ? '已满分达标！利用 sin(55°) = 1/(2h) → h ≈ 0.61λ 将方向图零陷精准置于 55°，同时保持了 20° 仰角方向的主瓣增益。'
                    : c2Submitted === 60
                      ? '60 分（仅满足一项约束）：提示——令 m=1 零点落在 55°，h = 1/(2 sin55°) ≈ 0.61λ。'
                      : '两项均未达标，试试调节架高让第一零点扫过 55°。'}
                </span>
              )}
            </div>
          </div>
        )}

        {/* C3 */}
        {activeTab === 'C3' && (
          <div style={{ display: 'grid', gap: 12 }}>
            <div style={{ fontSize: 13, color: 'var(--c-ink2)', lineHeight: '21px' }}>
              <b>任务要求：</b> 三单元八木（<code className="num">a = 0.003λ</code>），<b>总臂长 ≤ 0.50λ</b>。要求{' '}
              <b className="num">D ≥ 8.50 dBi</b> 且 <b className="num">F/B ≥ 12.0 dB</b>。达标得基础 70 分，额外根据 F/B 与输入电阻 R_in 奖励最高 +30 分（体验高 F/B 与低 R_in 的经典权衡）。
            </div>
            <div className="ctrls" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(175px, 1fr))', gap: 8 }}>
              <label className="sl">
                <span className="lb"><span>反射器长 L_r</span><b className="num">{c3Lr.toFixed(3)}λ</b></span>
                <input type="range" min={0.47} max={0.54} step={0.001} value={c3Lr} onChange={(e) => setC3Lr(parseFloat(e.target.value))} />
              </label>
              <label className="sl">
                <span className="lb"><span>反射器位置 x_r</span><b className="num">{c3Xr.toFixed(3)}λ</b></span>
                <input type="range" min={-0.3} max={-0.1} step={0.002} value={c3Xr} onChange={(e) => setC3Xr(parseFloat(e.target.value))} />
              </label>
              <label className="sl">
                <span className="lb"><span>有源振子长 L_d</span><b className="num">{c3Ld.toFixed(3)}λ</b></span>
                <input type="range" min={0.44} max={0.5} step={0.001} value={c3Ld} onChange={(e) => setC3Ld(parseFloat(e.target.value))} />
              </label>
              <label className="sl">
                <span className="lb"><span>引向器长 L_dir</span><b className="num">{c3Ldir.toFixed(3)}λ</b></span>
                <input type="range" min={0.41} max={0.47} step={0.001} value={c3Ldir} onChange={(e) => setC3Ldir(parseFloat(e.target.value))} />
              </label>
              <label className="sl">
                <span className="lb"><span>引向器位置 x_dir</span><b className="num">+{c3Xdir.toFixed(3)}λ</b></span>
                <input type="range" min={0.1} max={0.3} step={0.002} value={c3Xdir} onChange={(e) => setC3Xdir(parseFloat(e.target.value))} />
              </label>
            </div>
            <div className="readouts">
              <div className="ro" style={{ borderColor: c3Res.boomOk ? 'var(--c-geom)' : 'var(--c-warn)' }}>
                <div className="k">总臂长 (≤ 0.50λ)</div>
                <div className="v num">{c3Res.y.boomLambda.toFixed(3)} λ {c3Res.boomOk ? '✔' : '✗'}</div>
              </div>
              <div className="ro" style={{ borderColor: c3Res.dOk ? 'var(--c-geom)' : undefined }}>
                <div className="k">方向性 D (≥ 8.5 dBi)</div>
                <div className="v num">{c3Res.y.directivityDbi.toFixed(2)} dBi {c3Res.dOk ? '✔' : ''}</div>
              </div>
              <div className="ro" style={{ borderColor: c3Res.fbOk ? 'var(--c-geom)' : undefined }}>
                <div className="k">前后比 F/B (≥ 12 dB)</div>
                <div className="v num">{c3Res.y.fbDb.toFixed(2)} dB {c3Res.fbOk ? '✔' : ''}</div>
              </div>
              <div className="ro">
                <div className="k">输入阻抗 Z_in (R_in 越高加分越多)</div>
                <div className="v num">{c3Res.y.zin.re.toFixed(1)} {c3Res.y.zin.im >= 0 ? '+' : '−'} j{Math.abs(c3Res.y.zin.im).toFixed(1)} Ω</div>
              </div>
            </div>
            <div className="row" style={{ gap: 8, flexWrap: 'wrap' }}>
              <button type="button" className="ibtn sm pri" onClick={() => setC3Submitted(c3Res.score)}>
                <Award size={13} /> 提交 C3 检验
              </button>
              <button
                type="button"
                className="ibtn sm ghost"
                onClick={() => {
                  setC3Hint(true);
                  setC3Lr(0.491);
                  setC3Xr(-0.167);
                  setC3Ld(0.48);
                  setC3Ldir(0.45);
                  setC3Xdir(0.166);
                }}
              >
                <Lightbulb size={13} /> 载入一组可行参考解
              </button>
              {c3Submitted !== null && (
                <span style={{ fontSize: 12.5, fontWeight: 600, color: c3Submitted >= 70 ? 'var(--c-geom)' : 'var(--c-warn)' }}>
                  {c3Submitted >= 70
                    ? `达标得分：${c3Submitted} 分！（注意到高 F/B 时输入电阻往往跌破 20 Ω——这就是工程必须折衷的地方。）`
                    : '未同时满足臂长 ≤ 0.50λ、D ≥ 8.5 dBi 与 F/B ≥ 12 dB。'}
                </span>
              )}
              {c3Hint && (
                <span style={{ fontSize: 11.5, color: 'var(--c-ink3)' }}>
                  参考解：反射 0.491λ @ −0.167，有源 0.480λ，引向 0.450λ @ +0.166（臂长 0.333λ，D=8.65 dBi，F/B=20.9 dB，R_in=15.1 Ω）。
                </span>
              )}
            </div>
          </div>
        )}

        {/* C4 */}
        {activeTab === 'C4' && (
          <div style={{ display: 'grid', gap: 12 }}>
            <div style={{ fontSize: 13, color: 'var(--c-ink2)', lineHeight: '21px' }}>
              <b>任务要求：</b> 433.92 MHz 遥控器天线，最大外壳尺寸 <b className="num">≤ 5.0 cm</b>。需要 VSWR≤2 带宽{' '}
              <b className="num">≥ 1.7 MHz (0.39%)</b>，并使<b>辐射效率尽可能高</b>（得分 = 70 + 30×η_rad）。
            </div>
            <div className="ctrls" style={{ gridTemplateColumns: '1fr 1fr', gap: 10 }}>
              <label className="sl" data-tok="geom">
                <span className="lb"><span>天线最大尺寸 (≤ 5.0 cm)</span><b className="num">{c4DimCm.toFixed(1)} cm (ka = {c4Res.ka.toFixed(4)})</b></span>
                <input type="range" min={1.5} max={5.0} step={0.1} value={c4DimCm} onChange={(e) => setC4DimCm(parseFloat(e.target.value))} />
              </label>
              <label className="sl" data-tok="beam">
                <span className="lb"><span>设定辐射效率 η_rad</span><b className="num">{c4EtaPct}%</b></span>
                <input type="range" min={10} max={100} step={1} value={c4EtaPct} onChange={(e) => setC4EtaPct(parseInt(e.target.value, 10))} />
              </label>
            </div>
            <div className="readouts">
              <div className="ro">
                <div className="k">Q_min (无耗)</div>
                <div className="v num">{c4Res.chk.qMinLossless.toFixed(1)}</div>
              </div>
              <div className="ro">
                <div className="k">当前效率下带宽上限 (需 ≥ 0.39%)</div>
                <div className="v num" style={{ color: c4Res.bwOk ? 'var(--c-geom)' : 'var(--c-warn)' }}>
                  {c4Res.chk.currentEtaMaxFbwPct.toFixed(3)}% ({((c4Res.chk.currentEtaMaxFbwPct / 100) * 433.92).toFixed(2)} MHz)
                </div>
              </div>
              <div className="ro">
                <div className="k">预计得分 (70 + 30·η)</div>
                <div className="v num">{c4Res.pass ? `${c4Res.score} 分` : '未达标'}</div>
              </div>
            </div>
            <div className="row" style={{ gap: 8 }}>
              <button type="button" className="ibtn sm pri" onClick={() => setC4Submitted(c4Res.score)}>
                <Award size={13} /> 提交 C4 检验
              </button>
              {c4Submitted !== null && (
                <span style={{ fontSize: 12.5, fontWeight: 600, color: c4Submitted >= 95 ? 'var(--c-geom)' : 'var(--c-approx)' }}>
                  <CheckCircle2 size={14} style={{ display: 'inline', verticalAlign: '-2px', marginRight: 4 }} />
                  {c4Submitted === 100
                    ? '满分 100 分！5 cm 时 ka = 0.2274、无耗上限已有 0.790%（3.43 MHz），远超 1.7 MHz 需求，完全无需牺牲效率！'
                    : `得分 ${c4Submitted} 分：注意 5 cm 下无耗带宽上限已经大于 0.39%，不必为了“保险”故意压低效率或缩减尺寸！`}
                </span>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
      </MathProse>
  );
}
