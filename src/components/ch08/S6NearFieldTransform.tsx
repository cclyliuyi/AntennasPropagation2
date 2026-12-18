import { useEffect, useMemo, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react';
import { Pause, Play, RotateCcw } from 'lucide-react';
import {
  type NfAutPreset,
  type NfFfSimulationResult,
  planNearFieldScan,
  scannedCutDb,
  scanPhasorTrail,
  simulatePlanarNfFf,
} from '../../kernel/mimo/index.ts';
import { useElementVisible } from '../../hooks/useElementVisible.ts';
import { ReconcileCard } from './ReconcileCard.tsx';
import { scanPlanningAngle } from '../../chapters/ch08/design.ts';
import './MeasurementLab.css';

export interface S6Preset {
  autPreset?: NfAutPreset;
  daLambda?: number;
  probeDistLambda?: number;
  scanLambda?: number;
  spacingLambda?: number;
  edgeWindow?: boolean;
  beamDeg?: number;
  phaseLost?: boolean;
  planAngleDeg?: number;
  _nonce?: number;
}

interface S6NearFieldTransformProps {
  preset?: S6Preset | null;
  onSnapshot?: (p: S6Preset) => void;
}

type Settings = Required<Omit<S6Preset, '_nonce'|'planAngleDeg'>>;
const INITIAL: Settings = {
  autPreset: 'uniform_sq', daLambda: 6, probeDistLambda: 3, scanLambda: 18,
  spacingLambda: 0.5, edgeWindow: false, beamDeg: 0, phaseLost: false,
};
const apertures = [
  ['uniform_sq', '均匀方口径'],
  ['cosine_sq', '余弦锥削方口径'],
  ['circ_dish', '圆反射面口径'],
] as const;
const fmt = (x: number) => Number(x.toFixed(2));
const clamp = (x: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, x));

function loadSettings(current: Settings, p?: S6Preset | null): Settings {
  if (!p) return current;
  return {
    autPreset: p.autPreset ?? current.autPreset,
    daLambda: clamp(p.daLambda ?? current.daLambda, 2, 56),
    probeDistLambda: clamp(p.probeDistLambda ?? current.probeDistLambda, 2, 8),
    scanLambda: clamp(p.scanLambda ?? current.scanLambda, 4, 88),
    spacingLambda: clamp(p.spacingLambda ?? current.spacingLambda, 0.25, 1),
    edgeWindow: p.edgeWindow ?? current.edgeWindow,
    beamDeg: clamp(p.beamDeg ?? 0, -35, 35),
    phaseLost: p.phaseLost ?? false,
  };
}

export function S6NearFieldTransform({ preset, onSnapshot }: S6NearFieldTransformProps) {
  const [config, setConfig] = useState(() => loadSettings(INITIAL, preset));
  const [planAngleDeg, setPlanAngleDeg] = useState<number>(() => scanPlanningAngle(preset));
  const previous = useRef(preset);
  const report = useRef(onSnapshot);
  useEffect(() => {
    if (preset && preset !== previous.current) {
      setConfig((old) => loadSettings(old, preset));
      if (preset.planAngleDeg != null || preset.autPreset === 'circ_dish') setPlanAngleDeg(scanPlanningAngle(preset));
    }
    previous.current = preset;
  }, [preset]);
  useEffect(() => { report.current = onSnapshot; }, [onSnapshot]);
  useEffect(() => { report.current?.({...config,planAngleDeg}); }, [config,planAngleDeg]);

  const update = (patch: S6Preset) => setConfig((old) => ({ ...old, ...patch }));
  const { autPreset, daLambda, probeDistLambda, scanLambda, spacingLambda, edgeWindow, beamDeg, phaseLost } = config;
  const sim = useMemo(() => simulatePlanarNfFf(config), [config]);
  const plan = planNearFieldScan({
    daM: 1.2, freqGhz: 12, probeDistM: 0.15, targetValidAngleDeg: planAngleDeg, spacingLambda: 0.5,
  });
  const applyPlan = () => setConfig({
    ...INITIAL, autPreset: 'circ_dish', daLambda: 1.2 / plan.lambdaM, probeDistLambda: 0.15 / plan.lambdaM,
    scanLambda: (plan.pointsPerAxis - 1) * 0.5,
  });
  const w3 = Math.abs(daLambda - 1.2 / plan.lambdaM) < 0.05 && autPreset === 'circ_dish';

  return (
    <div className="sb wide measure8" id="sb-s6">
      <div className="sb-h">
        <div className="sb-h-l">
          <span className="sb-tag">S6</span>
          <span className="sb-title">平面近场扫描 · 从每一点的复电场还原远场</span>
        </div>
        <button type="button" className="ibtn sm" onClick={() => { setConfig({ ...INITIAL }); setPlanAngleDeg(45); }}>
          <RotateCcw size={14} /> 重置
        </button>
      </div>
      <div className="m8-invite">
        <strong>探头只量幅度，还能找准主瓣吗？</strong>
        <span>先让主瓣偏向 20°，保持同一批采样点，试着把所有相位都设成零。</span>
      </div>
      <div className="m8-choices">
        <div className="m8-line">
          <span>预设波束</span>
          {[0, 20].map((v) => (
            <button key={v} type="button" className="ibtn sm" aria-pressed={beamDeg === v}
              onClick={() => update({ beamDeg: v })}>{v ? '斜指 20°' : '正前方'}</button>
          ))}
        </div>
        <div className="m8-line">
          <span>送入变换</span>
          <button type="button" className="ibtn sm" aria-pressed={!phaseLost}
            onClick={() => update({ phaseLost: false })}>保留幅相</button>
          <button type="button" className="ibtn sm" aria-pressed={phaseLost}
            onClick={() => update({ phaseLost: true })}>只留幅度</button>
        </div>
        <div className="m8-line">
          <span>步长 Δ</span>
          {[0.25, 0.5, 0.75, 1].map((v) => (
            <button key={v} type="button" className="ibtn sm" aria-pressed={spacingLambda === v}
              onClick={() => update({ spacingLambda: v })}>{v}λ</button>
          ))}
        </div>
      </div>

      <ScanStage key={[autPreset, daLambda, probeDistLambda, scanLambda, spacingLambda, beamDeg, preset?._nonce].join('/')}
        sim={sim} config={config} />

      <div className="m8-choices">
        <div className="m8-line">
          <span>被测口径</span>
          {apertures.map(([id, label]) => (
            <button key={id} type="button" className="ibtn sm" aria-pressed={autPreset === id}
              onClick={() => update({ autPreset: id })}>{label}</button>
          ))}
        </div>
        <button type="button" className="ibtn sm" aria-pressed={edgeWindow}
          onClick={() => update({ edgeWindow: !edgeWindow })}>边缘余弦窗 {edgeWindow ? '开' : '关'}</button>
      </div>
      <div className="m8-scales">
        {([
          ['daLambda', '口径尺寸 D', 2, 56, 0.5],
          ['probeDistLambda', '探头距离 d', 2, 8, 0.5],
          ['scanLambda', '扫描框边长 L', 4, 88, 0.5],
        ] as const).map(([key, label, min, max, step]) => (
          <label key={key} className="ctrl-item">
            <span className="ctrl-top">{label}<output>{fmt(config[key])}λ</output></span>
            <input type="range" min={min} max={max} step={step} value={config[key]}
              onChange={(e) => update({ [key]: Number(e.target.value) })} />
          </label>
        ))}
      </div>
      <div className="m8-planner">
        <div>
          <b>规划 12 GHz、直径 1.2 m 反射面的扫描</b>
          <div>探头离口径 0.15 m，步长 λ/2 约 {plan.spacingMm.toFixed(2)} mm。你要测到多大的角度？</div>
        </div>
        <div className="m8-line">
          {[30, 45, 60].map((a) => (
            <button key={a} type="button" className="ibtn sm" aria-pressed={planAngleDeg === a}
              onClick={() => setPlanAngleDeg(a)}>±{a}°</button>
          ))}
        </div>
        <div>
          至少扫 {plan.scanSizeM.toFixed(3)} m，按整步排点需 <b>{plan.pointsPerAxis} × {plan.pointsPerAxis} = {plan.totalPoints.toLocaleString()} 点</b>。
          <div aria-live="polite">一天最多测 13,000 点，{plan.totalPoints <= 13000 ? '还可测' : '还缺'}
            {Math.abs(13000 - plan.totalPoints).toLocaleString()} 点。选好角域后再应用，试算期间下图保持原设置。</div>
        </div>
        <button type="button" className="ibtn sm" onClick={applyPlan}>用这组参数扫描</button>
        {w3 && (
          <div className="m8-aside">
            图中按 12 GHz 换算，当前跨度 {(sim.scanLambda * plan.lambdaM).toFixed(3)} m，步长 {(spacingLambda * plan.lambdaM * 1000).toFixed(2)} mm。
          </div>
        )}
      </div>
      <div className="m8-aside m8-foot">
        这里用单个切向场分量和理想探头，按角谱法传播。方向图取主切面，分别按各自峰值归一化。实际测量还要校正探头并记录另一极化分量。
      </div>
    </div>
  );
}

type Point = { x: number; y: number };

function ProbeMap({ sim, phase, rows, point, config, onSelect }: {
  sim: NfFfSimulationResult;
  phase: boolean;
  rows: number;
  point: Point;
  config: Settings;
  onSelect: (point: Point) => void;
}) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const n = sim.samplePointsPerAxis;
  const extent = sim.spacingLambda * n;
  const name = phase ? '相位' : '幅度';
  const apPct = config.daLambda / extent * 100;
  useEffect(() => {
    const ctx = canvas.current?.getContext('2d');
    if (!ctx) return;
    const image = ctx.createImageData(n, n);
    for (let k = 0; k < n * n; k++) {
      const amplitude = Math.pow(sim.sampleAmp[k], 0.65);
      const angle = sim.samplePhaseRad[k];
      const offset = 4 * k;
      if (phase) {
        // Cyclic hue. ±π share an identical color.
        image.data[offset] = 160 - 78 * Math.cos(angle);
        image.data[offset + 1] = 159 - 52 * Math.cos(angle + 2.1);
        image.data[offset + 2] = 150 + 70 * Math.sin(angle + 0.6);
      } else {
        image.data[offset] = 246 - amplitude * 221;
        image.data[offset + 1] = 245 - amplitude * 136;
        image.data[offset + 2] = 234 - amplitude * 79;
      }
      image.data[offset + 3] = 255;
    }
    ctx.putImageData(image, 0, 0);
  }, [sim, phase, n]);

  const move = (event: PointerEvent<HTMLDivElement>) => {
    const box = event.currentTarget.getBoundingClientRect();
    onSelect({
      x: clamp(Math.floor((event.clientX - box.left) / box.width * n), 0, n - 1),
      y: clamp(Math.floor((event.clientY - box.top) / box.height * n), 0, rows - 1),
    });
  };
  const step = (event: KeyboardEvent<HTMLDivElement>) => {
    const dx = Number(event.key === 'ArrowRight') - Number(event.key === 'ArrowLeft');
    const dy = Number(event.key === 'ArrowDown') - Number(event.key === 'ArrowUp');
    if (dx || dy) {
      event.preventDefault();
      onSelect({ x: clamp(point.x + dx, 0, n - 1), y: clamp(point.y + dy, 0, rows - 1) });
    }
  };
  const phaseDisabled = phase && sim.phaseLost;
  return (
    <div className="m8-map-slot">
      <div className="m8-map-label">
        <b>{name}</b>
        <span>{phaseDisabled ? '已弃用' : phase ? '−180° 至 180°' : '0 至 1'}</span>
      </div>
      <div className="m8-map" role="group" tabIndex={0}
        aria-label={`${name}图，方向键移动探头。正在读第${point.y + 1}行第${point.x + 1}列`}
        onKeyDown={step} onPointerDown={(e) => { e.currentTarget.setPointerCapture(e.pointerId); move(e); }}
        onPointerMove={(e) => { if (e.currentTarget.hasPointerCapture(e.pointerId)) move(e); }}>
        <canvas ref={canvas} width={n} height={n} style={{ opacity: phaseDisabled ? 0.25 : 1 }} />
        <div className="m8-mask" style={{ top: `${100 * rows / n}%` }} />
        <div className="m8-outline" style={{ width: `${apPct}%`, borderRadius: config.autPreset === 'circ_dish' ? '50%' : 0 }} />
        <div className="m8-target" style={{ left: `${(point.x + 0.5) * 100 / n}%`, top: `${(point.y + 0.5) * 100 / n}%` }} />
      </div>
      <div className="m8-key" aria-hidden="true">
        <span>{phase ? '−π' : '弱'}</span><i className={phase ? 'm8-phase' : 'm8-amp'} /><span>{phase ? 'π' : '强'}</span>
      </div>
    </div>
  );
}

function ScanStage({ sim, config }: { sim: NfFfSimulationResult; config: Settings }) {
  const stage = useRef<HTMLDivElement>(null);
  const visible = useElementVisible(stage, '0px');
  const n = sim.samplePointsPerAxis;
  const mid = Math.floor(n / 2);
  const [rows, setRows] = useState(n);
  const [running, setRunning] = useState(false);
  const [explain, setExplain] = useState(false);
  const [point, setPoint] = useState<Point | null>({ x: mid, y: mid });
  const complete = rows >= n;
  const probe = point ?? { x: mid, y: rows - 1 };
  const pos = probe.y * n + probe.x;
  const amp = sim.sampleAmp[pos];
  const phi = sim.samplePhaseRad[pos];
  const er = amp * Math.cos(phi);
  const ei = amp * Math.sin(phi);
  const coord = (i: number) => fmt((i - (n - 1) / 2) * sim.spacingLambda);
  const { phaseLost, beamDeg } = config;
  const cut = useMemo(() => rows >= n ? sim.transformedFarFieldDb : scannedCutDb(sim, rows), [sim, n, rows]);
  const peak = sim.anglesDeg[cut.indexOf(Math.max(...cut))];
  const haveSignal = Math.max(...cut) > -60;
  const start = () => { setPoint(null); if (complete) setRows(1); setRunning(true); };
  const moveProbe = (p: Point) => { setRunning(false); setPoint(p); };
  const seek = (r: number) => { setRunning(false); setPoint(null); setRows(r); };
  useEffect(() => {
    if (complete) { setRunning(false); return; }
    if (!running || !visible) return;
    const timer = window.setInterval(() => {
      if (!document.hidden) setRows((r) => Math.min(n, r + 1));
    }, clamp(5100 / n, 35, 160));
    return () => window.clearInterval(timer);
  }, [running, visible, n, complete]);

  const worst = sim.maxDevIndex;
  const mismatch = phaseLost ? '丢弃相位' : sim.aliased ? '可能混叠'
    : sim.validAngleDeg <= 0 ? '扫描框过小' : sim.validAngleDeg < Math.abs(beamDeg) ? '主瓣超出有效角'
    : sim.maxDevInValidAngleDb >= 1.2 ? '偏差较大' : '';
  const issue = phaseLost
    ? '把每一点的相位都设成零，各项在正前方同相相加。即使原波束斜指，重建的主瓣也会回到 0°。恢复相位看它能否回到原方向。'
    : sim.aliased
      ? '步长超过半波长，平面波谱的副本可能折回可见区。试试斜指 20°、步长 1λ，再把步长改回 0.5λ，观察负角一侧的峰。'
      : '加大扫描框或缩短探头距离，观察有效角和偏差。边缘窗能减轻硬截断，也可能压低本来有用的边缘场。';
  return (
    <div ref={stage} className="m8-stage">
      <div className="m8-scan-row">
        <div className="m8-line">
          <button type="button" className="ibtn sm m8-play" onClick={() => running ? setRunning(false) : start()}>
            {running ? <Pause size={14} /> : <Play size={14} />}
            {running ? '暂停' : complete ? '逐行扫描' : '继续扫描'}
          </button>
          <button type="button" className="ibtn sm" onClick={() => seek(n)} disabled={complete}>扫完</button>
        </div>
        <input aria-label="已扫描行数" type="range" min={1} max={n} step={1} value={rows} onChange={(e) => seek(Number(e.target.value))} />
        <output>{rows} / {n} 行 · {(rows * n).toLocaleString()} 点</output>
      </div>
      <div className="m8-views">
        <div className="m8-record">
          <div className="m8-maps">
            {[false, true].map((phase) => (
              <ProbeMap key={String(phase)} sim={sim} phase={phase} rows={rows} point={probe} config={config} onSelect={moveProbe} />
            ))}
          </div>
          <div className="m8-probe">
            <svg viewBox="0 0 84 84" role="img" aria-label="当前测点的复电场相量">
              <circle cx={42} cy={42} r={37} fill="#fffdf8" stroke="#ced4d2" />
              <path d="M 2,42 H 82 M 42,2 V 82" stroke="#b8c4c5" />
              <line x1={42} y1={42} x2={42 + er * 37} y2={42 - ei * 37} stroke="#175f91" strokeWidth={2.4} />
              <circle cx={42 + er * 37} cy={42 - ei * 37} r={3} fill="#175f91" />
              {phaseLost && <line x1={42} y1={42} x2={42 + amp * 37} y2={42} stroke="#ad471e" strokeWidth={3} />}
            </svg>
            <div>
              <div>探头位置 ({coord(probe.x)}λ, {coord(probe.y)}λ)</div>
              <strong>|E| = {amp.toFixed(3)}　φ = {amp < 1e-6 ? '无定义' : `${(phi * 180 / Math.PI).toFixed(1)}°`}</strong>
              <div>记录 {er.toFixed(3)} {ei < 0 ? '−' : '+'} j{Math.abs(ei).toFixed(3)}</div>
              {phaseLost && <div className="m8-warn">变换只用 {amp.toFixed(3)} + j0</div>}
            </div>
          </div>
          <div className="m8-aside">拖动探头或用方向键读点。向右为 +x，向下为 +y。虚线是口径投影，实际跨度 {fmt(sim.scanLambda)}λ{sim.scanLambda !== config.scanLambda && '（向上取整步）'}。</div>
        </div>
        <div className="m8-plot">
          <div className="m8-map-label">
            <b>{complete ? '二维 FFT 远场切面' : '已扫各行的远场预览'}</b>
            <strong>{haveSignal ? `峰值方向 ${fmt(peak)}°` : '暂无有效信号'}</strong>
          </div>
          <div className="m8-line m8-aside">
            <span className="m8-reference">口径直接计算</span>
            <span className="m8-estimate">{phaseLost ? '仅幅度变换' : '近场变换'}</span>
            <span>相对电平 / dB</span>
          </div>
          <PatternPlot key={String(phaseLost)} sim={sim} cut={cut} />
          <div className="m8-aside">{sim.validAngleDeg > 0
            ? `几何有效角 ±${sim.validAngleDeg.toFixed(1)}°，灰区超出扫描框覆盖范围。`
            : '扫描框没有覆盖整个口径，请加大 L。'}</div>
          <div className={mismatch && complete ? 'm8-callout m8-warn' : 'm8-callout'}>
            {!complete ? '斜线区尚未采样。主切面上，同一列可先相加，再沿横向做 FFT。继续扫描，观察峰值方向和副瓣。'
              : mismatch ? issue
              : beamDeg ? '口径各点存在有规律的相位差。试着只保留幅度，看主瓣还指向原来的方向吗？'
              : '正前方的主瓣可能掩盖相位信息的作用。切到斜指 20°，再比较两种记录方式。'}
          </div>
        </div>
      </div>
      <details className="m8-sums" onToggle={(e) => setExplain(e.currentTarget.open)}>
        <summary>FFT 怎样从这些箭头中找出 20°？</summary>
        {explain && (
          <div className="m8-sum-row">
            <div>
              <b>拿同一张记录，试两个观察方向。</b>
              <div>先把同一列的电场相加。看向 θ 时，给相邻两列多补 2π(Δ/λ)sin θ 的相位，再把蓝色线段首尾相接。哪组更接近一条直线？</div>
              <div className="m8-aside">橙线从起点直达终点，读数为合成场幅度与各点加权幅度之和的比值。FFT 同时试许多方向，图上的远场还乘了方向投影因子。</div>
            </div>
            {[0, 20].map((angle) => <TrialSum key={angle} angle={angle} sim={sim} rows={rows} />)}
          </div>
        )}
      </details>
      {complete && worst < 0 && <div className="m8-warn">有效角内缺少可比方向。加大扫描框后再作核验。</div>}
      {complete && worst >= 0 && (
        <ReconcileCard
          title={`可比范围内偏差最大的方向为 ${fmt(sim.anglesDeg[worst])}°`}
          leftLabel="直接计算的相对电平"
          leftValue={`${sim.directFarFieldDb[worst].toFixed(2)} dB`}
          leftSub={`基准峰值方向 ${fmt(sim.anglesDeg[sim.directFarFieldDb.indexOf(0)])}°`}
          rightLabel="扫描重建的相对电平"
          rightValue={`${sim.transformedFarFieldDb[worst].toFixed(2)} dB`}
          rightSub={`重建峰值方向 ${fmt(peak)}°`}
          matches={sim.maxDevInValidAngleDb < 1.2}
          deltaText={`${mismatch ? mismatch + ' · ' : ''}最大偏差 ${sim.maxDevInValidAngleDb.toFixed(2)} dB`}
          matchNote="在几何有效角内，比较基准高于 −30 dB 的方向。本例把最大偏差小于 1.2 dB 作为教学对照目标。"
          mismatchTitle="偏差怎样计算？"
          mismatchReason="取几何有效角内基准不低于 −30 dB 的各方向，求两条归一化曲线读数之差的绝对值，再取最大值。峰值方向相近也可能有很大的副瓣偏差。"
        />
      )}
    </div>
  );
}

function PatternPlot({ sim, cut }: { sim: NfFfSimulationResult; cut: number[] }) {
  const [close, setClose] = useState(sim.anglesDeg.length > 1000 && !sim.aliased && !sim.phaseLost);
  const center = sim.anglesDeg[sim.directFarFieldDb.indexOf(0)];
  const half = close ? 6 : 80;
  const start = close ? center - half : -80;
  const x = (deg: number) => 38 + (deg - start) * 346 / (half * 2);
  const y = (db: number) => 12 - db * 2.8;
  const path = (data: number[]) => {
    let d = '';
    sim.anglesDeg.forEach((angle, i) => {
      if (angle < start || angle > start + 2 * half) return;
      d += `${d ? 'L' : 'M'}${x(angle).toFixed(1)},${y(data[i]).toFixed(1)}`;
    });
    return d;
  };
  const left = clamp(x(-sim.validAngleDeg), 38, 384);
  const right = clamp(x(sim.validAngleDeg), 38, 384);
  const idx = sim.maxDevIndex;
  const worstX = x(sim.anglesDeg[idx]);
  return (
    <>
      <svg viewBox="0 0 410 208" role="img" aria-label="远场主切面曲线，横轴为观察角，纵轴为归一化相对电平">
        <rect x="38" y="12" width={left - 38} height="168" fill="#e8e9e6" />
        <rect x={right} y="12" width={384 - right} height="168" fill="#e8e9e6" />
        {[-60, -50, -40, -30, -20, -10, 0].map((db) => (
          <g key={db}>
            <line x1="38" x2="384" y1={y(db)} y2={y(db)} stroke="#d9ddd9" />
            <text x="32" y={y(db) + 4} textAnchor="end">{db}</text>
          </g>
        ))}
        {Array.from({ length: 5 }, (_, i) => start + half * i / 2).map((angle) => (
          <g key={angle}>
            <line x1={x(angle)} x2={x(angle)} y1={12} y2={180} stroke="#d9ddd9" />
            <text x={x(angle)} y="201" textAnchor="middle">{fmt(angle)}°</text>
          </g>
        ))}
        <path d={path(sim.directFarFieldDb)} fill="none" stroke="#374954" strokeWidth="2.2" strokeDasharray="5 4" />
        <path d={path(cut)} fill="none" stroke="#b24a1c" strokeWidth="1.8" />
        {cut === sim.transformedFarFieldDb && idx >= 0 && worstX >= 38 && worstX <= 384 && (
          <g>
            <line x1={worstX} x2={worstX} y1={12} y2={180} stroke="#426e75" strokeDasharray="2 3" />
            <circle cx={worstX} cy={y(sim.directFarFieldDb[idx])} r={3.3} fill="#374954" />
            <circle cx={worstX} cy={y(cut[idx])} r={2.8} fill="#b24a1c" stroke="white" />
          </g>
        )}
      </svg>
      <button type="button" className="ibtn sm" aria-pressed={close} onClick={() => setClose((v) => !v)}>
        {close ? '看完整切面' : '放大基准主瓣'}
      </button>
    </>
  );
}

function TrialSum({ sim, rows, angle }: { sim: NfFfSimulationResult; rows: number; angle: number }) {
  const { path, fraction } = scanPhasorTrail(sim, rows, angle);
  const points = path.map(({ re, im }) => ({ x: 70 + re * 64, y: 70 - im * 64 }));
  const end = points[points.length - 1];
  return (
    <div>
      <b>看向 {angle}°</b>
      <svg viewBox="0 0 140 140" role="img" aria-label={`${angle} 度方向逐列相加`}>
        <circle cx={70} cy={70} r={64} fill="#fffdf8" stroke="#cfd7d5" />
        <path d="M 6,70 H 134 M 70,6 V 134" stroke="#d5dfdf" />
        <polyline points={points.map(({ x, y }) => `${x},${y}`).join(' ')} fill="none" stroke="#195f8b" strokeWidth={2.5} />
        {points.map(({ x, y }, i) => <circle key={i} cx={x} cy={y} r={1.7} fill="#195f8b" />)}
        <line x1={70} y1={70} x2={end.x} y2={end.y} stroke="#c0501d" strokeWidth={1.7} />
        <circle cx={end.x} cy={end.y} r={3} fill="#c0501d" />
      </svg>
      <output>{(100 * fraction).toFixed(1)}%</output>
    </div>
  );
}
