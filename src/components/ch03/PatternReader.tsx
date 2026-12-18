import { useEffect, useMemo, useRef, useState } from 'react';
import { circularFarField } from './readingConditions.ts';
import { Compass, RotateCcw, Upload } from 'lucide-react';
import {
  PATTERN_LIBRARY_META,
  computeFullPatternMetrics,
  defaultPlacementFor,
  evaluatePatternField,
  parsePatternCsv,
  samplePlaneCut,
  type PatternPresetId,
  type PatternSpec,
  type PlacementMode,
} from '../../kernel/metrics/index.ts';
import { KernelPeek } from '../KernelPeek.tsx';
import { MathProse } from '../RichText.tsx';

export type PatternScaleMode = 'db' | 'power' | 'field';

interface PatternReaderProps {
  externalPreset?: Record<string, unknown> | null;
}

const SAMPLE_CSV = `# theta_deg, dB (示例：自定义窄波束)
0, 0
5, -1.2
10, -4.5
15, -10.8
20, -24.0
28, -16.5
38, -28.0
55, -22.0
90, -32.0
180, -30.0`;

export function circularPoint(spec: PatternSpec, angleDeg: number, floorDb: number) {
  // The lobe finder works at a finer resolution than the one-degree plot.
  const field = evaluatePatternField(spec, Math.abs(angleDeg) * Math.PI / 180, 0);
  const power = field ** 2;
  const db = power > 1e-12 ? Math.max(floorDb, 10 * Math.log10(power)) : floorDb;
  return { angleDeg, field, power, db };
}

export function PatternReader({ externalPreset }: PatternReaderProps) {
  const [patternId, setPatternId] = useState<PatternPresetId>('hertz');
  const [qVal, setQVal] = useState(4);
  const [lengthLam, setLengthLam] = useState(6);
  const [diamLam, setDiamLam] = useState(10);
  const [placement, setPlacement] = useState<PlacementMode>('wire');
  const [scale, setScale] = useState<PatternScaleMode>('power');
  const [floorDb, setFloorDb] = useState(-40);
  const [cutAngleDeg, setCutAngleDeg] = useState(0);
  const [cursorDeg, setCursorDeg] = useState(90);

  // Annotation layers
  const [showPeak, setShowPeak] = useState(true);
  const [showHpbw, setShowHpbw] = useState(true);
  const [showSll, setShowSll] = useState(true);
  const [showFb, setShowFb] = useState(false);
  const [showBeamEff, setShowBeamEff] = useState(true);

  // CSV drawer
  const [csvOpen, setCsvOpen] = useState(false);
  const [csvText, setCsvText] = useState(SAMPLE_CSV);
  const [csvSamples, setCsvSamples] = useState<{ thetaDeg: number; phiDeg: number; gainDb: number }[]>();
  const [csvErr, setCsvErr] = useState<string | null>(null);

  // 3D orbit rotation (yaw, pitch in deg)
  const [yawDeg, setYawDeg] = useState(36);
  const [pitchDeg, setPitchDeg] = useState(24);
  const dragRef = useRef<{ x: number; y: number; yaw: number; pitch: number } | null>(null);
  const canvas3dRef = useRef<HTMLCanvasElement | null>(null);
  const [frame, refresh] = useState(0);
  useEffect(() => {
    const canvas = canvas3dRef.current;
    if (!canvas) return;
    const redraw = () => refresh(v => v + 1);
    const size = new ResizeObserver(redraw);
    const theme = new MutationObserver(redraw);
    size.observe(canvas);
    theme.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
    return () => { size.disconnect(); theme.disconnect(); };
  }, []);

  // Apply external presets
  useEffect(() => {
    if (!externalPreset) return;
    if (typeof externalPreset.patternId === 'string') {
      const id = externalPreset.patternId as PatternPresetId;
      setPatternId(id);
      setPlacement((externalPreset.placement as PlacementMode) ?? defaultPlacementFor(id));
    }
    if (typeof externalPreset.q === 'number') setQVal(externalPreset.q);
    if (typeof externalPreset.lengthLambda === 'number') setLengthLam(externalPreset.lengthLambda);
    if (typeof externalPreset.diamLambda === 'number') setDiamLam(externalPreset.diamLambda);
    if (typeof externalPreset.scale === 'string') setScale(externalPreset.scale as PatternScaleMode);
    if (typeof externalPreset.placement === 'string') setPlacement(externalPreset.placement as PlacementMode);
    if (typeof externalPreset.cursorDeg === 'number') setCursorDeg(externalPreset.cursorDeg);
    if (typeof externalPreset.cutAngleDeg === 'number') setCutAngleDeg(externalPreset.cutAngleDeg);
  }, [externalPreset]);

  const spec: PatternSpec = useMemo(
    () => ({
      id: patternId,
      q: qVal,
      lengthLambda: lengthLam,
      diamLambda: diamLam,
      csvSamples,
      placement,
    }),
    [patternId, qVal, lengthLam, diamLam, csvSamples, placement],
  );

  const metrics = useMemo(() => computeFullPatternMetrics(spec), [spec]);
  const eCutSamples = useMemo(() => samplePlaneCut(spec, 'E', 0, 361, floorDb), [spec, floorDb]);
  const hCutSamples = useMemo(() => samplePlaneCut(spec, 'H', 0, 361, floorDb), [spec, floorDb]);
  const activeCutSamples = useMemo(() => {
    if (cutAngleDeg === 0) return eCutSamples;
    const cut = samplePlaneCut(spec, 'custom', cutAngleDeg, 361, floorDb);
    if (placement !== 'wire') return cut;
    // Custom wire cuts in the kernel measure from +x, whereas the original
    // E cut measures from +z. Keep the same broadside at +90° during rotation.
    return cut.map(({ angleDeg }) => ({
      ...cut[(270 - angleDeg) % 360],
      angleDeg,
    }));
  }, [spec, cutAngleDeg, eCutSamples, floorDb, placement]);

  // Map a sample to radial [0, 1] according to scale
  const normRadius = (field: number, power: number, db: number) => {
    if (scale === 'field') return field;
    if (scale === 'power') return power;
    return Math.max(0, (db - floorDb) / Math.abs(floorDb));
  };

  // Cursor sample lookup on active cut
  const cursorSample = useMemo(() => {
    if (spec.id === 'uniformCircular' && placement === 'aperture') return circularPoint(spec, cursorDeg, floorDb);
    const idx = Math.max(0, Math.min(activeCutSamples.length - 1, Math.round(cursorDeg + 180)));
    return activeCutSamples[idx];
  }, [activeCutSamples, cursorDeg, spec, placement, floorDb]);

  // Render rotatable 3D surface on 2D canvas (fast, crisp, zero WebGL SwiftShader stall)
  useEffect(() => {
    const canvas = canvas3dRef.current;
    if (!canvas) return;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const rect = canvas.getBoundingClientRect();
    const w = Math.max(300, Math.round(rect.width));
    const h = Math.max(280, Math.round(rect.height));
    canvas.width = w * dpr;
    canvas.height = h * dpr;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const style = getComputedStyle(canvas);
    const cPanel = style.getPropertyValue('--c-panel').trim() || '#fff';
    const cRule = style.getPropertyValue('--c-rule').trim() || '#e4e2dc';
    const cInk2 = style.getPropertyValue('--c-ink2').trim() || '#555';
    const cInk3 = style.getPropertyValue('--c-ink3').trim() || '#888';
    const cBeam = style.getPropertyValue('--c-beam').trim() || '#1F5FD6';
    const cEfield = style.getPropertyValue('--c-efield').trim() || '#0E8F80';
    const cHfield = style.getPropertyValue('--c-hfield').trim() || '#D9731A';

    ctx.fillStyle = cPanel;
    ctx.fillRect(0, 0, w, h);

    const cx = w * 0.5;
    const cy = h * 0.52;
    const R = Math.min(w, h) * 0.37;

    const yaw = (yawDeg * Math.PI) / 180;
    const pitch = (pitchDeg * Math.PI) / 180;
    const cyaw = Math.cos(yaw);
    const syaw = Math.sin(yaw);
    const cp = Math.cos(pitch);
    const sp = Math.sin(pitch);

    const project = (x: number, y: number, z: number) => {
      // Rotate around z by yaw, then tilt by pitch
      const x1 = x * cyaw - y * syaw;
      const y1 = x * syaw + y * cyaw;
      const z1 = z;
      const y2 = y1 * cp - z1 * sp;
      const z2 = y1 * sp + z1 * cp;
      return { sx: cx + x1 * R, sy: cy - z2 * R, depth: y2 };
    };

    // Draw faint observation sphere wireframe (lat/lon every 30 deg)
    ctx.strokeStyle = cRule;
    ctx.lineWidth = 0.7;
    for (let deg = -60; deg <= 60; deg += 30) {
      const lat = (deg * Math.PI) / 180;
      const rz = Math.sin(lat);
      const rc = Math.cos(lat);
      ctx.beginPath();
      for (let i = 0; i <= 48; i++) {
        const ph = (i / 48) * 2 * Math.PI;
        const p = project(rc * Math.cos(ph), rc * Math.sin(ph), rz);
        if (i === 0) ctx.moveTo(p.sx, p.sy);
        else ctx.lineTo(p.sx, p.sy);
      }
      ctx.stroke();
    }

    // Coordinate axes
    const axes: [number, number, number, string][] = [
      [1.18, 0, 0, '+x'],
      [0, 1.18, 0, '+y'],
      [0, 0, 1.18, '+z'],
    ];
    ctx.font = '11px var(--f-mono), monospace';
    for (const [ax, ay, az, lbl] of axes) {
      const o = project(0, 0, 0);
      const tip = project(ax, ay, az);
      ctx.strokeStyle = cInk3;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(o.sx, o.sy);
      ctx.lineTo(tip.sx, tip.sy);
      ctx.stroke();
      ctx.fillStyle = cInk2;
      ctx.fillText(lbl, tip.sx + 4, tip.sy + 3);
    }

    // Build 3D radiation pattern mesh patches & painter-sort by depth
    const nTh = 32;
    const nPh = 40;
    const pts: { sx: number; sy: number; depth: number; r: number }[][] = [];
    for (let it = 0; it <= nTh; it++) {
      const th = (it / nTh) * Math.PI;
      const st = Math.sin(th);
      const ct = Math.cos(th);
      const row: { sx: number; sy: number; depth: number; r: number }[] = [];
      for (let ip = 0; ip <= nPh; ip++) {
        const ph = (ip / nPh) * 2 * Math.PI;
        const f = evaluatePatternField(spec, th, ph);
        const pwr = f * f;
        const db = pwr > 1e-10 ? Math.max(floorDb, 10 * Math.log10(pwr)) : floorDb;
        const r = normRadius(f, pwr, db);
        const pr = project(r * st * Math.cos(ph), r * st * Math.sin(ph), r * ct);
        row.push({ ...pr, r });
      }
      pts.push(row);
    }

    const quads: {
      p00: { sx: number; sy: number };
      p10: { sx: number; sy: number };
      p11: { sx: number; sy: number };
      p01: { sx: number; sy: number };
      depth: number;
      val: number;
    }[] = [];

    for (let it = 0; it < nTh; it++) {
      for (let ip = 0; ip < nPh; ip++) {
        const p00 = pts[it][ip];
        const p10 = pts[it + 1][ip];
        const p11 = pts[it + 1][ip + 1];
        const p01 = pts[it][ip + 1];
        const val = 0.25 * (p00.r + p10.r + p11.r + p01.r);
        if (val < 0.01) continue;
        const depth = 0.25 * (p00.depth + p10.depth + p11.depth + p01.depth);
        quads.push({ p00, p10, p11, p01, depth, val });
      }
    }
    quads.sort((a, b) => b.depth - a.depth);

    for (const q of quads) {
      ctx.beginPath();
      ctx.moveTo(q.p00.sx, q.p00.sy);
      ctx.lineTo(q.p10.sx, q.p10.sy);
      ctx.lineTo(q.p11.sx, q.p11.sy);
      ctx.lineTo(q.p01.sx, q.p01.sy);
      ctx.closePath();
      // Color map: beam blue at peak -> teal at mid -> subtle slate at low sidelobes
      const alpha = 0.22 + 0.62 * q.val;
      ctx.fillStyle =
        q.val > 0.72
          ? `rgba(31, 95, 214, ${alpha.toFixed(2)})`
          : q.val > 0.35
            ? `rgba(14, 143, 128, ${(alpha * 0.85).toFixed(2)})`
            : `rgba(140, 106, 79, ${(alpha * 0.65).toFixed(2)})`;
      ctx.fill();
      ctx.strokeStyle = 'rgba(26,29,35,0.12)';
      ctx.lineWidth = 0.45;
      ctx.stroke();
    }

    // Highlight E-plane and H-plane cut rings on the 3D surface
    const drawCutRing = (plane: 'E' | 'H', color: string) => {
      ctx.beginPath();
      for (let i = 0; i <= 180; i++) {
        const aRad = -Math.PI + (2 * Math.PI * i) / 180;
        let th: number;
        let ph: number;
        if (placement === 'wire') {
          if (plane === 'E') {
            th = Math.abs(aRad);
            ph = aRad >= 0 ? 0 : Math.PI;
          } else {
            th = Math.PI * 0.5;
            ph = (aRad + 2 * Math.PI) % (2 * Math.PI);
          }
        } else {
          th = Math.abs(aRad);
          const base = plane === 'E' ? 0 : Math.PI * 0.5;
          ph = aRad >= 0 ? base : base + Math.PI;
        }
        const f = evaluatePatternField(spec, th, ph);
        const pwr = f * f;
        const db = pwr > 1e-10 ? Math.max(floorDb, 10 * Math.log10(pwr)) : floorDb;
        const r = normRadius(f, pwr, db);
        const pt = project(r * Math.sin(th) * Math.cos(ph), r * Math.sin(th) * Math.sin(ph), r * Math.cos(th));
        if (i === 0) ctx.moveTo(pt.sx, pt.sy);
        else ctx.lineTo(pt.sx, pt.sy);
      }
      ctx.strokeStyle = color;
      ctx.lineWidth = 2.0;
      ctx.stroke();
    };
    drawCutRing('E', cEfield);
    drawCutRing('H', cHfield);

    // Legend overlay in canvas
    ctx.fillStyle = cInk3;
    ctx.font = '11px var(--f-ui), sans-serif';
    ctx.fillText('拖动或用方向键旋转 · 蓝线 E 面 · 橙线 H 面', 12, h - 10, w - 24);
    ctx.fillStyle = cBeam;
    ctx.font = '600 11px var(--f-mono), monospace';
    ctx.fillText(
      `D = ${metrics.directivity.directivityDbi.toFixed(2)} dBi (${metrics.directivity.directivity.toFixed(2)})`,
      12,
      20,
    );
  }, [spec, scale, floorDb, yawDeg, pitchDeg, placement, metrics, frame]);

  // Helper to build SVG polar path
  const buildPolarPath = (samples: typeof eCutSamples, radiusPx: number) => {
    const pts: string[] = [];
    for (let i = 0; i < samples.length; i += 2) {
      const s = samples[i];
      const rad = (s.angleDeg * Math.PI) / 180;
      const r = normRadius(s.field, s.power, s.db) * radiusPx;
      // 0 deg at top (+y up), +90 deg to right
      pts.push(`${(r * Math.sin(rad)).toFixed(1)},${(-r * Math.cos(rad)).toFixed(1)}`);
    }
    return pts.join(' ');
  };

  // Helper to build Cartesian SVG polyline
  const cartPath = useMemo(() => {
    const pts: string[] = [];
    for (let i = 0; i < activeCutSamples.length; i += 2) {
      const s = activeCutSamples[i];
      const x = 44 + ((s.angleDeg + 180) / 360) * 440;
      const yFrac = normRadius(s.field, s.power, s.db);
      const y = 148 - yFrac * 124;
      pts.push(`${x.toFixed(1)},${y.toFixed(1)}`);
    }
    return pts.join(' ');
  }, [activeCutSamples, scale, floorDb]);

  const meta = PATTERN_LIBRARY_META[patternId];
  const onHertzCut = patternId === 'hertz' && placement === 'wire' && cutAngleDeg === 0;
  const level = cursorSample.power < 1e-20 ? '零点' : (10 * Math.log10(cursorSample.power)).toFixed(2) + ' dB';
  const halfPowerRadius = normRadius(Math.SQRT1_2, 0.5, 10 * Math.log10(0.5));

  function inspectDipole(angle: number) {
    setPatternId('hertz');
    setPlacement('wire');
    setCutAngleDeg(0);
    setCursorDeg(angle);
  }

  return (
    <MathProse>
    <div className="sbx" id="sbx-S1" data-testid="s1-pattern-reader">
      <div className="sbx-h">
        <span className="sb-id">S1</span>
        <span className="sbx-t">{patternId === 'hertz' ? '从三米球面读基本振子方向图' : patternId === 'csv' ? '读取导入的方向图' : '比较理论远场方向图'}</span>
        <span style={{ flex: 1 }} />
        <button type="button" className="ibtn sm" onClick={() => {
          inspectDipole(90); setQVal(4); setLengthLam(6); setDiamLam(10);
          setScale('power'); setFloorDb(-40); setShowPeak(true); setShowHpbw(true);
          setShowSll(true); setShowFb(false); setShowBeamEff(true);
          setCsvOpen(false); setYawDeg(36); setPitchDeg(24);
        }}>复位到基本振子</button>
        <button
          type="button"
          className="ibtn sm ghost"
          onClick={() => {
            setYawDeg(36);
            setPitchDeg(24);
          }}
        >
          <RotateCcw size={12} /> 重置视角
        </button>
      </div>

      {/* Controls strip */}
      <div className="sbx-c" style={{ display: 'grid', gap: 10 }}>
        <div style={{ display: 'flex', gap: 7, alignItems: 'center', flexWrap: 'wrap' }} role="group" aria-label="基本振子子午面探针">
          <strong style={{ fontSize: 13 }}>基本振子</strong>
          {[0, 30, 45, 90, 135].map((angle) => (
            <button type="button" className="ibtn sm" key={angle}
              aria-pressed={onHertzCut && cursorDeg === angle}
              onClick={() => inspectDipole(angle)}>
              {angle === 0 ? '轴上 0°' : angle === 90 ? '正侧面 90°' : angle + '°'}
            </button>
          ))}
        </div>
          <div className="gauge-choices" role="group" aria-label="圆口径的理论远场">
            <button type="button" className="ibtn sm" aria-pressed={patternId === 'uniformCircular' && diamLam === 10}
              onClick={() => {
                setPatternId('uniformCircular'); setPlacement('aperture'); setCutAngleDeg(0);
                setScale('db'); setDiamLam(10); setFloorDb(-40); setCursorDeg(0); setShowSll(true);
              }}>换成 10λ 圆口径 · 分贝刻度</button>
            {patternId === 'uniformCircular' && placement === 'aperture' && metrics.eCut.maxSllAngleDeg !== null &&
              <button type="button" className="ibtn sm" onClick={() => {
                setScale('db'); setCutAngleDeg(0); setShowSll(true); setFloorDb(-40);
                setCursorDeg(Number(metrics.eCut.maxSllAngleDeg!.toFixed(2)));
              }}>把游标移到最高副瓣</button>}
          </div>
          {patternId === 'uniformCircular' && placement === 'aperture' && <div aria-live="polite" style={{ lineHeight: 1.7, fontSize: 13 }}>
            {circularFarField(diamLam)} 游标在 {cursorDeg}°，功率为峰值的 {(cursorSample.power*100).toFixed(2)}%（{level}）。
          </div>}
        {onHertzCut && (
          <div aria-live="polite" style={{ lineHeight: 1.7, fontSize: 13, color: 'var(--c-ink2)' }}>
            极角从振子正轴量起。当前 θ = {Math.abs(cursorDeg)}°，辐射场幅为峰值的 {(cursorSample.field * 100).toFixed(1)}%，
            功率为峰值的 {(cursorSample.power * 100).toFixed(1)}%。正侧面两边的半功率点相隔 90°。
            {cursorSample.power < 1e-20 && '轴上辐射为零，近处仍有径向电场。'}
          </div>
        )}
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, alignItems: 'center' }}>
          <label style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: 12.5 }}>
            <span style={{ color: 'var(--c-ink2)' }}>方向图库</span>
            <select
              aria-label="选择方向图库预设"
              value={patternId}
              onChange={(e) => {
                const next = e.target.value as PatternPresetId;
                setPatternId(next);
                if (next !== 'uniformCircular') setCursorDeg(Math.round(cursorDeg));
                setPlacement(defaultPlacementFor(next));
                if (next === 'csv') setCsvOpen(true);
              }}
              style={{
                height: 30,
                padding: '0 8px',
                borderRadius: 6,
                border: '1px solid var(--c-rule2)',
                background: 'var(--c-panel)',
                fontSize: 12.5,
              }}
            >
              {(Object.keys(PATTERN_LIBRARY_META) as PatternPresetId[]).map((k) => (
                <option key={k} value={k}>
                  {PATTERN_LIBRARY_META[k].name}
                </option>
              ))}
            </select>
          </label>

          {/* Coordinate placement switch (Spec §3.1 State E) */}
          <div className="seg" role="group" aria-label="坐标放置约定" style={{ flexWrap: 'wrap' }}>
            <button
              type="button"
              aria-pressed={placement === 'wire'}
              onClick={() => setPlacement('wire')}
            >
              线天线放置（θ峰值=90°）
            </button>
            <button
              type="button"
              aria-pressed={placement === 'aperture'}
              onClick={() => setPlacement('aperture')}
            >
              面天线放置（θ峰值=0°）
            </button>
          </div>

          {/* Scale switch (Spec §3.1 State C) */}
          <div className="seg" role="group" aria-label="方向图刻度">
            <button type="button" aria-pressed={scale === 'field'} onClick={() => setScale('field')}>
              线性场 |F|
            </button>
            <button type="button" aria-pressed={scale === 'power'} onClick={() => setScale('power')}>
              线性功率 |F|²
            </button>
            <button type="button" aria-pressed={scale === 'db'} onClick={() => setScale('db')}>
              dB 刻度
            </button>
          </div>

          {scale === 'db' && (
            <div className="seg" role="group" aria-label="dB 下限">
              {[-20, -30, -40, -60].map((fl) => (
                <button
                  key={fl}
                  type="button"
                  aria-pressed={floorDb === fl}
                  onClick={() => setFloorDb(fl)}
                >
                  {fl} dB
                </button>
              ))}
            </div>
          )}

          <button type="button" className="ibtn sm" onClick={() => setCsvOpen((v) => !v)}>
            <Upload size={12} /> CSV 导入
          </button>
        </div>

        {/* Dynamic parameter sliders */}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))', gap: 12 }}>
          {patternId === 'cosq' && (
            <label className="sl" data-tok="beam">
              <span className="lb">
                <span>cos^q 指数 q</span>
                <b className="num">q = {qVal.toFixed(1)}</b>
              </span>
              <input
                type="range"
                min={0.5}
                max={60}
                step={0.5}
                value={qVal}
                onChange={(e) => setQVal(Number(e.target.value))}
              />
            </label>
          )}
          {patternId === 'uniformLine' && (
            <label className="sl" data-tok="geom">
              <span className="lb">
                <span>线源电长度 L / λ</span>
                <b className="num">{lengthLam.toFixed(1)} λ</b>
              </span>
              <input
                type="range"
                min={1}
                max={20}
                step={0.5}
                value={lengthLam}
                onChange={(e) => setLengthLam(Number(e.target.value))}
              />
            </label>
          )}
          {patternId === 'uniformCircular' && (
            <label className="sl" data-tok="geom">
              <span className="lb">
                <span>圆口径直径 D_a / λ</span>
                <b className="num">{diamLam.toFixed(1)} λ</b>
              </span>
              <input
                type="range"
                min={1}
                max={20}
                step={0.5}
                value={diamLam}
                onChange={(e) => setDiamLam(Number(e.target.value))}
              />
            </label>
          )}

          <label className="sl" data-tok="phase">
            <span className="lb">
              <span>截面绕峰值方向转过的角度</span>
              <b className="num">{cutAngleDeg}° {cutAngleDeg === 0 ? '(E面)' : cutAngleDeg === 90 ? '(H面)' : ''}</b>
            </span>
            <input
              type="range"
              min={0}
              max={90}
              step={5}
              value={cutAngleDeg}
              onChange={(e) => setCutAngleDeg(Number(e.target.value))}
            />
          </label>

          <label className="sl" data-tok="efield">
            <span className="lb">
              <span>切面游标读数角度</span>
              <b className="num">
                {cursorDeg >= 0 ? '+' : ''}
                {cursorDeg}° → {level} (|F|²={cursorSample.power.toFixed(3)})
              </b>
            </span>
            <input
              type="range"
              min={-180}
              max={180}
              step={patternId === 'uniformCircular' && placement === 'aperture' ? .05 : 1}
              value={cursorDeg}
              onChange={(e) => setCursorDeg(Number(e.target.value))}
            />
          </label>
        </div>

        {/* Annotation checkboxes */}
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 14, fontSize: 12, color: 'var(--c-ink2)' }}>
          <span style={{ color: 'var(--c-ink3)', display: 'inline-flex', alignItems: 'center', gap: 4 }}>
            <Compass size={13} /> 标注层：
          </span>
          {[
            ['峰值', showPeak, setShowPeak],
            ['HPBW (−3 dB)', showHpbw, setShowHpbw],
            ['最高副瓣 SLL', showSll, setShowSll],
            ['前后比 F/B (±30°锥)', showFb, setShowFb],
            ['波束效率', showBeamEff, setShowBeamEff],
          ].map(([label, val, setter]) => (
            <label key={label as string} className="chk" style={{ fontSize: 12 }}>
              <input
                type="checkbox"
                checked={val as boolean}
                onChange={(e) => (setter as (b: boolean) => void)(e.target.checked)}
              />
              {label as string}
            </label>
          ))}
        </div>

        {csvOpen && (
          <div style={{ padding: 10, background: 'var(--c-panel)', border: '1px solid var(--c-rule)', borderRadius: 6, display: 'grid', gap: 8 }}>
            <div style={{ fontSize: 12, color: 'var(--c-ink2)' }}>
              粘贴 CSV（每行 <code>theta_deg, dB</code> 或 <code>theta_deg, phi_deg, dB</code>，本地解析不上传，≤ 361×181 点）：
            </div>
            <textarea
              rows={4}
              value={csvText}
              onChange={(e) => setCsvText(e.target.value)}
              style={{
                width: '100%',
                fontFamily: 'var(--f-mono)',
                fontSize: 11.5,
                padding: 8,
                borderRadius: 4,
                border: '1px solid var(--c-rule2)',
                background: 'var(--c-sunk)',
              }}
            />
            <div className="row" style={{ gap: 8 }}>
              <button
                type="button"
                className="ibtn sm pri"
                onClick={() => {
                  const res = parsePatternCsv(csvText);
                  if (res.error) {
                    setCsvErr(res.error);
                  } else {
                    setCsvErr(null);
                    setCsvSamples(res.samples);
                    setPatternId('csv');
                    setPlacement('aperture');
                    setCsvOpen(false);
                  }
                }}
              >
                应用 CSV 方向图
              </button>
              <button type="button" className="ibtn sm ghost" onClick={() => setCsvOpen(false)}>
                关闭
              </button>
              {csvErr && <span style={{ fontSize: 12, color: 'var(--c-warn)' }}>{csvErr}</span>}
            </div>
          </div>
        )}
      </div>

      {/* Main 2-column stage: Left 3D sphere + Right polar E/H + Cartesian */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 360px), 1fr))',
          gap: 1,
          background: 'var(--c-rule)',
        }}
      >
        {/* Left: Interactive 3D Pattern */}
        <div style={{ background: 'var(--c-panel)', position: 'relative', minHeight: 370 }}>
          <canvas
            ref={canvas3dRef}
            tabIndex={0}
            aria-label="三维方向图，左右键转动方位，上下键改变俯仰"
            onKeyDown={e => {
              if (!['ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].includes(e.key)) return;
              e.preventDefault();
              if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') setYawDeg(y => y + (e.key === 'ArrowLeft' ? -5 : 5));
              else setPitchDeg(p => Math.max(-80, Math.min(80, p + (e.key === 'ArrowDown' ? 5 : -5))));
            }}
            onPointerCancel={() => { dragRef.current = null; }}
            style={{ width: '100%', height: 390, cursor: 'grab' }}
            onPointerDown={(e) => {
              e.currentTarget.setPointerCapture(e.pointerId);
              dragRef.current = { x: e.clientX, y: e.clientY, yaw: yawDeg, pitch: pitchDeg };
            }}
            onPointerMove={(e) => {
              if (!dragRef.current) return;
              const dx = e.clientX - dragRef.current.x;
              const dy = e.clientY - dragRef.current.y;
              setYawDeg(dragRef.current.yaw + dx * 0.6);
              setPitchDeg(Math.max(-80, Math.min(80, dragRef.current.pitch + dy * 0.5)));
            }}
            onPointerUp={() => {
              dragRef.current = null;
            }}
          />
        </div>

        {/* Right: E/H Polar plots + Cartesian plot */}
        <div style={{ background: 'var(--c-panel)', padding: 12, display: 'grid', gap: 10 }}>
          {/* Top row: E-plane & H-plane polar */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 10 }}>
            {[
              { title: 'E 面极坐标', samples: eCutSamples, cut: metrics.eCut, color: 'var(--c-efield)' },
              { title: 'H 面极坐标', samples: hCutSamples, cut: metrics.hCut, color: 'var(--c-hfield)' },
            ].map((p) => {
              const rMax = 72;
              const r3db = halfPowerRadius * rMax;
              return (
                <div
                  key={p.title}
                  style={{
                    border: '1px solid var(--c-rule)',
                    borderRadius: 6,
                    padding: '6px 8px',
                    background: 'var(--c-sunk)',
                  }}
                >
                  <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', fontSize: 11.5, marginBottom: 2 }}>
                    <strong style={{ color: p.color }}>{p.title}</strong>
                    <span className="num" style={{ color: 'var(--c-ink2)' }}>
                      HPBW: {p.cut.omni ? '全向 (—)' : p.cut.hpbwDeg ? `${p.cut.hpbwDeg.toFixed(2)}°` : '—'}
                    </span>
                  </div>
                  <svg viewBox="-88 -84 176 168" width="100%" style={{ maxHeight: 162 }}>
                    {[1, 0.75, 0.5, 0.25].map((f) => (
                      <circle key={f} cx={0} cy={0} r={rMax * f} fill="none" stroke="var(--c-rule)" strokeWidth={0.8} />
                    ))}
                    {showHpbw && (
                      <circle cx={0} cy={0} r={r3db} fill="none" stroke="var(--c-beam)" strokeDasharray="3 3" strokeWidth={0.9} />
                    )}
                    <line x1={-rMax - 4} y1={0} x2={rMax + 4} y2={0} stroke="var(--c-rule)" />
                    <line x1={0} y1={-rMax - 4} x2={0} y2={rMax + 4} stroke="var(--c-rule)" />
                    <text x={3} y={-rMax - 1} fontSize={8.5} fill="var(--c-ink3)" fontFamily="var(--f-mono)">0°</text>
                    <text x={rMax + 2} y={3} fontSize={8.5} fill="var(--c-ink3)" fontFamily="var(--f-mono)">90°</text>
                    <polygon
                      points={buildPolarPath(p.samples, rMax)}
                      fill={`color-mix(in srgb, ${p.color} 16%, transparent)`}
                      stroke={p.color}
                      strokeWidth={1.8}
                    />
                    {showPeak && !p.cut.omni && (
                      <circle cx={rMax * Math.sin(p.cut.peakAngleDeg * Math.PI / 180)}
                        cy={-rMax * Math.cos(p.cut.peakAngleDeg * Math.PI / 180)} r={3} fill={p.color} />
                    )}
                    {p.cut === metrics.eCut && cutAngleDeg === 0 && (
                      <circle
                        cx={rMax * normRadius(cursorSample.field, cursorSample.power, cursorSample.db) * Math.sin(cursorDeg * Math.PI / 180)}
                        cy={-rMax * normRadius(cursorSample.field, cursorSample.power, cursorSample.db) * Math.cos(cursorDeg * Math.PI / 180)}
                        r={4} fill="var(--c-phase)" stroke="var(--c-paper)" />
                    )}
                    {showHpbw && !p.cut.omni && p.cut.hpbwLowDeg !== null && p.cut.hpbwHighDeg !== null && (
                      <>
                        {[p.cut.hpbwLowDeg, p.cut.hpbwHighDeg].map((deg, idx) => {
                          const rad = (deg * Math.PI) / 180;
                          return (
                            <line
                              key={idx}
                              x1={0}
                              y1={0}
                              x2={r3db * Math.sin(rad)}
                              y2={-r3db * Math.cos(rad)}
                              stroke="var(--c-beam)"
                              strokeWidth={1.1}
                              strokeDasharray="2 2"
                            />
                          );
                        })}
                      </>
                    )}
                  </svg>
                </div>
              );
            })}
          </div>

          {/* Bottom: Cartesian cut plot */}
          <div style={{ border: '1px solid var(--c-rule)', borderRadius: 6, padding: '6px 8px', background: 'var(--c-sunk)' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 11.5, marginBottom: 2 }}>
              <span style={{ color: 'var(--c-ink)' }}>
                直角坐标切面（{cutAngleDeg === 0 ? 'E 面' : cutAngleDeg === 90 ? 'H 面' : `转过 ${cutAngleDeg}°`} · {scale === 'db' ? 'dB' : scale === 'power' ? '线性功率' : '线性场强'}）
              </span>
              <span className="num" style={{ color: 'var(--c-ink3)' }}>
                {cutAngleDeg === 0 && (metrics.eCut.maxSllDb !== null ? `SLL ${metrics.eCut.maxSllDb.toFixed(2)} dBc` : '无副瓣')}
              </span>
            </div>
            <svg viewBox="0 0 500 168" width="100%" style={{ maxHeight: 164 }}>
              {/* Grid lines */}
              {[0, 0.25, 0.5, 0.75, 1].map((frac) => {
                const y = 148 - frac * 124;
                const label =
                  scale === 'db'
                    ? `${(floorDb + frac * Math.abs(floorDb)).toFixed(0)}`
                    : frac.toFixed(2);
                return (
                  <g key={frac}>
                    <line x1={44} y1={y} x2={484} y2={y} stroke="var(--c-rule)" strokeWidth={0.8} />
                    <text x={40} y={y + 3} textAnchor="end" fontSize={9.5} fill="var(--c-ink3)" fontFamily="var(--f-mono)">
                      {label}
                    </text>
                  </g>
                );
              })}
              {/* -3 dB reference line */}
              {showHpbw && (
                <>
                  {(() => {
                    const y3 = 148 - halfPowerRadius * 124;
                    return (
                      <line x1={44} y1={y3} x2={484} y2={y3} stroke="var(--c-beam)" strokeDasharray="4 3" strokeWidth={1} />
                    );
                  })()}
                </>
              )}
              {/* Angle ticks */}
              {[-180, -90, 0, 90, 180].map((deg) => {
                const x = 44 + ((deg + 180) / 360) * 440;
                return (
                  <g key={deg}>
                    <line x1={x} y1={24} x2={x} y2={148} stroke="var(--c-rule)" strokeWidth={0.7} />
                    <text x={x} y={162} textAnchor="middle" fontSize={9.5} fill="var(--c-ink3)" fontFamily="var(--f-mono)">
                      {deg}°
                    </text>
                  </g>
                );
              })}
              {/* Pattern curve */}
              <polyline points={cartPath} fill="none" stroke="var(--c-efield)" strokeWidth={2} />
              {/* SLL marker */}
              {showSll && cutAngleDeg === 0 && metrics.eCut.maxSllDb !== null && metrics.eCut.maxSllAngleDeg !== null && scale === 'db' && (
                (() => {
                  const sx = 44 + ((metrics.eCut.maxSllAngleDeg + 180) / 360) * 440;
                  const sy = 148 - Math.max(0, (metrics.eCut.maxSllDb - floorDb) / Math.abs(floorDb)) * 124;
                  return (
                    <g>
                      <circle cx={sx} cy={sy} r={3.5} fill="var(--c-warn)" />
                      <text x={sx + 5} y={sy - 4} fontSize={9.5} fill="var(--c-warn)" fontFamily="var(--f-mono)">
                        SLL {metrics.eCut.maxSllDb.toFixed(1)} dBc
                      </text>
                    </g>
                  );
                })()
              )}
              {/* Interactive cursor line */}
              {(() => {
                const cx = 44 + ((cursorDeg + 180) / 360) * 440;
                const cy = 148 - normRadius(cursorSample.field, cursorSample.power, cursorSample.db) * 124;
                return (
                  <g>
                    <line x1={cx} y1={24} x2={cx} y2={148} stroke="var(--c-phase)" strokeWidth={1.1} strokeDasharray="2 2" />
                    <circle cx={cx} cy={cy} r={4} fill="var(--c-phase)" />
                  </g>
                );
              })()}
            </svg>
          </div>
        </div>
      </div>

      {/* Live metrics readout strip */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(145px, 1fr))',
          gap: 10,
          padding: '12px 16px',
          background: 'var(--c-panel)',
          borderTop: '1px solid var(--c-rule)',
        }}
      >
        <div>
          <div style={{ fontSize: 11, color: 'var(--c-ink3)' }}>E 面 / H 面 HPBW</div>
          <div className="num" style={{ fontSize: 14, fontWeight: 600 }}>
            {metrics.eCut.omni ? '全向' : metrics.eCut.hpbwDeg === null ? '—' : `${metrics.eCut.hpbwDeg.toFixed(2)}°`} /{' '}
            {metrics.hCut.omni ? '全向 (—)' : metrics.hCut.hpbwDeg === null ? '—' : `${metrics.hCut.hpbwDeg.toFixed(2)}°`}
          </div>
        </div>
        <div>
          <div style={{ fontSize: 11, color: 'var(--c-ink3)' }}>第一零点波束宽度 FNBW</div>
          <div className="num" style={{ fontSize: 14, fontWeight: 600 }}>
            {metrics.eCut.fnbwDeg ? `${metrics.eCut.fnbwDeg.toFixed(2)}°` : '—'}
          </div>
        </div>
        <div>
          <div style={{ fontSize: 11, color: 'var(--c-ink3)' }}>最高副瓣电平 SLL</div>
          <div className="num" style={{ fontSize: 14, fontWeight: 600, color: metrics.eCut.maxSllDb !== null ? 'var(--c-warn)' : 'var(--c-ink2)' }}>
            {metrics.eCut.maxSllDb !== null ? `${metrics.eCut.maxSllDb.toFixed(2)} dBc` : '无副瓣'}
          </div>
        </div>
        {showFb && (
          <div>
            <div style={{ fontSize: 11, color: 'var(--c-ink3)' }}>前后比 F/B (±30° 锥)</div>
            <div className="num" style={{ fontSize: 14, fontWeight: 600 }}>
              {metrics.eCut.fbDb === null ? '—' : !Number.isFinite(metrics.eCut.fbDb) ? '∞ dB（单向）' : `${metrics.eCut.fbDb.toFixed(1)} dB`}
            </div>
          </div>
        )}
        <div>
          <div style={{ fontSize: 11, color: 'var(--c-ink3)' }}>方向性系数 D（精确积分）</div>
          <div className="num" style={{ fontSize: 14, fontWeight: 600, color: 'var(--c-beam)' }}>
            {metrics.directivity.directivityDbi.toFixed(2)} dBi ({metrics.directivity.directivity.toFixed(2)})
          </div>
        </div>
        {showBeamEff && (
          <div>
            <div style={{ fontSize: 11, color: 'var(--c-ink3)' }}>主瓣波束效率</div>
            <div className="num" style={{ fontSize: 14, fontWeight: 600, color: 'var(--c-amp)' }}>
              {(metrics.beamEfficiency * 100).toFixed(1)}%
            </div>
          </div>
        )}
      </div>

      {/* Convention note when switching placement */}
      <div style={{ padding: '8px 16px', fontSize: 12, color: 'var(--c-ink2)', background: 'var(--c-sunk)', borderTop: '1px solid var(--c-rule)' }}>
        <strong style={{ color: 'var(--c-ink)' }}>{meta.name}</strong>：{meta.note}
        <span style={{ color: 'var(--c-ink3)', marginLeft: 10 }}>
          全书约定提示：线天线（第 1–4 章）沿 z 轴放置（θ峰值=90°）；面天线与阵列（第 5–8 章）口面在 xy 平面（θ改从法线量起）。
        </span>
      </div>

      <KernelPeek
        modelName="metrics/pattern.ts + metrics/directivity.ts"
        validity="所有指标（HPBW、FNBW、SLL、F/B ±30° 锥、波束效率、Ω_A、D）均由同一高阶高斯-勒让德求积 + Brent 寻根内核实时计算，而非静态查表。"
        formulas={[
          'computeFullPatternMetrics(spec)',
          'analyzeCutFunction(powerFn) -> { hpbwDeg, fnbwDeg, maxSllDb, fbDb }',
          'D = 4π / ∮|F(θ,φ)|² dΩ',
        ]}
        metrics={[
          { label: 'Ω_A', value: `${metrics.directivity.omegaASr.toFixed(4)} sr` },
          { label: 'D(dBd)', value: `${metrics.directivity.directivityDbd.toFixed(2)} dBd` },
          { label: '波束效率', value: `${(metrics.beamEfficiency * 100).toFixed(1)}%` },
        ]}
      />
    </div>
      </MathProse>
  );
}
