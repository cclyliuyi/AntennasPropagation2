import { useState } from 'react';
import { MathProse } from '../RichText.tsx';

export type StackupFeedKind = 'probe' | 'inset' | 'proximity' | 'aperture';

interface StackupSceneProps {
  WMm: number;
  LMm: number;
  hMm: number;
  epsR: number;
  feedType?: StackupFeedKind;
  x0Mm?: number;
  compact?: boolean;
  defaultExplode?: number;
}

/**
 * Generates clean orthographic + isometric SVG markup (with mm annotations)
 * for Workshop 7.W 《平面天线设计论证单》 export.
 */
export function buildStackupSvgMarkup(params: {
  WMm: number;
  LMm: number;
  hMm: number;
  epsR: number;
  x0Mm: number;
  feedType: string;
}): string {
  const { WMm, LMm, hMm, epsR, x0Mm, feedType } = params;
  const maxDim = Math.max(WMm, LMm, 10);
  const scale = 140 / maxDim;
  const pw = LMm * scale;
  const ph = WMm * scale;
  const px = 40 + (160 - pw) / 2;
  const py = 26 + (140 - ph) / 2;
  const fx = px + (x0Mm / Math.max(LMm, 1e-6)) * pw;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 420 190" width="420" height="190" font-family="monospace" font-size="11">
  <rect x="0" y="0" width="420" height="190" fill="#FBFAF7" stroke="#CFCBC1"/>
  <text x="14" y="18" fill="#1A1D23" font-weight="600">俯视尺寸图 (mm) · εr=${epsR}, h=${hMm.toFixed(2)} mm</text>
  <rect x="${(px - 18).toFixed(1)}" y="${(py - 14).toFixed(1)}" width="${(pw + 36).toFixed(1)}" height="${(ph + 28).toFixed(1)}" fill="#DCCFE3" fill-opacity="0.45" stroke="#8A8F9A" stroke-dasharray="3 2"/>
  <rect x="${px.toFixed(1)}" y="${py.toFixed(1)}" width="${pw.toFixed(1)}" height="${ph.toFixed(1)}" fill="#A87B0A" fill-opacity="0.2" stroke="#1A1D23" stroke-width="1.4"/>
  <circle cx="${fx.toFixed(1)}" cy="${(py + ph / 2).toFixed(1)}" r="4" fill="#C2337A"/>
  <text x="${(px + pw / 2).toFixed(1)}" y="${(py + ph + 14).toFixed(1)}" text-anchor="middle" fill="#1A1D23">L = ${LMm.toFixed(2)} mm</text>
  <text x="${(px - 8).toFixed(1)}" y="${(py + ph / 2).toFixed(1)}" text-anchor="end" fill="#1A1D23">W = ${WMm.toFixed(2)} mm</text>
  <text x="236" y="48" fill="#555B68">馈电方式：${feedType}</text>
  <text x="236" y="68" fill="#555B68">馈电内嵌：x₀ = ${x0Mm.toFixed(2)} mm</text>
  <text x="236" y="88" fill="#555B68">基片厚度：h = ${hMm.toFixed(2)} mm</text>
  <text x="236" y="108" fill="#555B68">物理尺寸：W×L = ${WMm.toFixed(2)}×${LMm.toFixed(2)} mm</text>
  <line x1="236" y1="136" x2="394" y2="136" stroke="#1A1D23" stroke-width="3"/>
  <rect x="236" y="122" width="158" height="14" fill="#DCCFE3" stroke="#8A8F9A"/>
  <line x1="264" y1="122" x2="366" y2="122" stroke="#A87B0A" stroke-width="2.5"/>
  <text x="315" y="154" text-anchor="middle" fill="#555B68">侧视叠层（地板 z=0 / 基片 / 贴片 z=h）</text>
</svg>`;
}

/**
 * Isometric exploded PCB stackup view (Spec §4 & §8 <StackupScene>).
 * Layers: Ground plane (--c-ink 20%), Dielectric substrate (--c-medium-3, >= 4 px),
 * Copper patch (--c-ink outline + subtle metallic tint), and Feed geometry.
 */
export function StackupScene({
  WMm,
  LMm,
  hMm,
  epsR,
  feedType = 'probe',
  x0Mm,
  compact = false,
  defaultExplode = 0.55,
}: StackupSceneProps) {
  const [explode, setExplode] = useState(defaultExplode);

  const wH = compact ? 154 : 210;
  const aspect = Math.max(0.55, Math.min(1.65, WMm / Math.max(LMm, 1e-3)));
  const subThickPx = Math.max(5, Math.min(22, (hMm / Math.max(LMm, 10)) * 120));
  const sep = explode * (compact ? 22 : 30);

  // Isometric diamond helper centered at (cx, cy)
  const isoRect = (cx: number, cy: number, rx: number, ry: number) => {
    const p1 = `${cx},${cy - ry}`;
    const p2 = `${cx + rx},${cy}`;
    const p3 = `${cx},${cy + ry}`;
    const p4 = `${cx - rx},${cy}`;
    return `${p1} ${p2} ${p3} ${p4}`;
  };

  const cx = 146;
  const baseCy = compact ? 106 : 140;
  const gndRx = 102;
  const gndRy = 40;

  const subCy = baseCy - 8 - sep * 0.85;
  const patchCy = subCy - subThickPx - sep * 0.95;

  const patchRx = 56;
  const patchRy = Math.max(18, Math.min(34, 24 * aspect));
  const labelX = 262;
  const feedFrac = x0Mm !== undefined && LMm > 0 ? Math.max(0, Math.min(0.5, x0Mm / LMm)) : 0.37;
  // Position along x-axis from left corner (-patchRx, 0) to right corner (+patchRx, 0)
  const feedDx = (-0.5 + feedFrac) * patchRx * 1.15;
  const feedDy = (-0.5 + feedFrac) * patchRy * 0.25;

  const isMultiLayer = feedType === 'proximity' || feedType === 'aperture';

  return (
    <MathProse>
    <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
      <svg
        viewBox={`0 0 376 ${wH}`}
        style={{
          width: '100%',
          height: compact ? 156 : 204,
          background: 'var(--c-sunk)',
          borderRadius: 6,
          border: '1px solid var(--c-rule)',
        }}
        role="img"
        aria-label={`微带贴片叠层等轴测图，长 ${LMm.toFixed(1)} mm，宽 ${WMm.toFixed(1)} mm，厚 ${hMm.toFixed(2)} mm`}
      >
        {/* Aperture feed bottom microstrip layer (below ground) */}
        {feedType === 'aperture' && (
          <g>
            <polygon
              points={isoRect(cx, baseCy + 14 + sep * 0.4, gndRx * 0.86, gndRy * 0.86)}
              fill="var(--c-medium-2)"
              fillOpacity={0.55}
              stroke="var(--c-rule2)"
              strokeWidth={1}
            />
            <line
              x1={cx - 60}
              y1={baseCy + 14 + sep * 0.4 + 18}
              x2={cx + 12}
              y2={baseCy + 14 + sep * 0.4 - 4}
              stroke="var(--c-current)"
              strokeWidth={3.5}
            />
            <text x={labelX} y={baseCy + 20 + sep * 0.4} fontSize={10} fill="var(--c-ink3)" fontFamily="var(--f-mono)">
              底馈线
            </text>
          </g>
        )}

        {/* Ground plane z = 0 */}
        <g>
          <polygon
            points={isoRect(cx, baseCy, gndRx, gndRy)}
            fill="color-mix(in srgb, var(--c-ink) 20%, transparent)"
            stroke="var(--c-ink2)"
            strokeWidth={1}
          />
          {feedType === 'aperture' && (
            <line
              x1={cx - 10}
              y1={baseCy - 8}
              x2={cx + 10}
              y2={baseCy + 8}
              stroke="var(--c-paper)"
              strokeWidth={3}
            />
          )}
          <text x={labelX} y={baseCy + 12} fontSize={10} fill="var(--c-ink2)" fontFamily="var(--f-mono)">
            地板 z=0
          </text>
        </g>

        {/* Substrate slab (with side walls proportional to hMm, >= 5px) */}
        <g>
          {/* Left-front & right-front substrate thickness faces */}
          <polygon
            points={`${cx - gndRx},${subCy} ${cx},${subCy + gndRy} ${cx},${subCy + gndRy + subThickPx} ${cx - gndRx},${subCy + subThickPx}`}
            fill="var(--c-medium-3)"
            fillOpacity={0.82}
            stroke="var(--c-rule2)"
            strokeWidth={0.9}
          />
          <polygon
            points={`${cx + gndRx},${subCy} ${cx},${subCy + gndRy} ${cx},${subCy + gndRy + subThickPx} ${cx + gndRx},${subCy + subThickPx}`}
            fill="color-mix(in srgb, var(--c-medium-3) 76%, var(--c-ink))"
            fillOpacity={0.75}
            stroke="var(--c-rule2)"
            strokeWidth={0.9}
          />
          {/* Top face */}
          <polygon
            points={isoRect(cx, subCy, gndRx, gndRy)}
            fill="var(--c-medium-3)"
            fillOpacity={0.62}
            stroke="var(--c-rule2)"
            strokeWidth={1}
          />
          <text x={labelX} y={subCy - 2} fontSize={10} fill="var(--c-ink2)" fontFamily="var(--f-mono)">
            基片 εr={epsR.toFixed(1)}
          </text>
          <text x={labelX} y={subCy + 10} fontSize={9.5} fill="var(--c-ink3)" fontFamily="var(--f-mono)">
            h={hMm.toFixed(2)}mm
          </text>
        </g>

        {/* Middle feed line for proximity coupling */}
        {feedType === 'proximity' && (
          <g>
            <line
              x1={cx - 88}
              y1={subCy + 6}
              x2={cx - 8}
              y2={subCy - 6}
              stroke="var(--c-current)"
              strokeWidth={3.5}
            />
            <text x={10} y={subCy + 4} fontSize={10} fill="var(--c-current)" fontFamily="var(--f-mono)">
              中层馈线
            </text>
          </g>
        )}

        {/* Coaxial probe vertical pin */}
        {feedType === 'probe' && (
          <line
            x1={cx + feedDx}
            y1={baseCy + feedDy}
            x2={cx + feedDx}
            y2={patchCy + feedDy}
            stroke="var(--c-current)"
            strokeWidth={2.2}
            strokeDasharray={explode > 0.2 ? '3 2' : undefined}
          />
        )}

        {/* Top radiating copper patch z = h */}
        <g>
          <polygon
            points={isoRect(cx, patchCy, patchRx, patchRy)}
            fill="color-mix(in srgb, var(--c-geom) 20%, var(--c-panel))"
            stroke="var(--c-ink)"
            strokeWidth={1.35}
          />
          {/* Inset microstrip feed trace */}
          {feedType === 'inset' && (
            <line
              x1={cx - gndRx * 0.85}
              y1={patchCy + patchRy * 0.25}
              x2={cx + feedDx}
              y2={patchCy + feedDy}
              stroke="var(--c-current)"
              strokeWidth={3}
            />
          )}
          {/* Feed point marker */}
          {(feedType === 'probe' || feedType === 'inset') && (
            <circle
              cx={cx + feedDx}
              cy={patchCy + feedDy}
              r={4}
              fill="var(--c-current)"
              stroke="var(--c-panel)"
              strokeWidth={1.2}
            />
          )}
          <text x={labelX} y={patchCy + 4} fontSize={10} fill="var(--c-ink)" fontFamily="var(--f-mono)">
            贴片 z=h
          </text>
        </g>

        {/* Dimension readout HUD */}
        <text x={12} y={18} fontSize={10.5} fill="var(--c-ink2)" fontFamily="var(--f-mono)">
          {isMultiLayer ? '多层耦合叠层' : '单层微带叠层'} · L={LMm.toFixed(2)} mm × W={WMm.toFixed(2)} mm
        </text>
      </svg>

      <label className="sl" data-tok="geom">
        <span className="lb">
          <span>装配 / 爆炸视图滑块</span>
          <b className="num">{explode < 0.08 ? '装配态' : `${Math.round(explode * 100)}% 展开`}</b>
        </span>
        <input
          type="range"
          min={0}
          max={1}
          step={0.02}
          value={explode}
          onChange={(e) => setExplode(parseFloat(e.target.value))}
        />
      </label>
    </div>
      </MathProse>
  );
}
