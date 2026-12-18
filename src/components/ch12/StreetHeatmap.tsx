import { useEffect, useMemo, useRef, useState, type PointerEvent } from 'react';
import { streetGrid, fieldAt, lowestStreetSample, wavelengthM } from '../../chapters/ch12/channel.ts';
import { firstRecovery, RECOVERY_POWER } from '../../chapters/ch12/insights.ts';
import { useStreet } from '../../chapters/ch12/StreetContext.tsx';
import { fractions, ProbeHeader, useProbeWindow } from './StreetProbe.tsx';

const palette = [
  [-28, 40, 79, 150],
  [-10, 129, 186, 226],
  [0, 255, 246, 221],
  [6, 235, 144, 81],
];
export function heatColor(db: number): [number, number, number] {
  const level = Math.min(6, Math.max(-28, db));
  let i = 1;
  while (i < 3 && level > palette[i][0]) i++;
  const a = palette[i - 1],
    b = palette[i];
  const t = (level - a[0]) / (b[0] - a[0]);
  const u = (k: number) => Math.round(a[k] + (b[k] - a[k]) * t);
  return [u(1), u(2), u(3)];
}

function Trace({
  values,
  probe,
  title,
  power,
}: {
  values: number[];
  probe: number;
  title: string;
  power: number;
}) {
  const y = (p: number) => 10 + (10 - Math.max(-30, Math.min(10, 10 * Math.log10(p)))) * 1.65;
  const path = values
    .map((v, i) => (i ? 'L' : 'M') + ((i * 210) / (values.length - 1)).toFixed(2) + ',' + y(v).toFixed(2))
    .join('');
  return (
    <div>
      <div className="p12-note">{title}</div>
      <svg viewBox="0 0 210 86" role="img" aria-label={title} width="100%">
        <rect width="210" height="86" fill="#f6f8fb" rx="6" />
        {[1, 0.01].map((p) => (
          <line key={p} x1="0" y1={y(p)} x2="210" y2={y(p)} stroke="#cad3dc" strokeDasharray="3 2" />
        ))}
        <line x1="0" y1={y(RECOVERY_POWER)} x2="210" y2={y(RECOVERY_POWER)} stroke="#ae481d" strokeDasharray="4 3" />
        <path d={path} fill="none" stroke="#215b92" strokeWidth="1.4" />
        <line x1={probe * 210} x2={probe * 210} y1="0" y2="86" stroke="#ae481d" />
        <circle cx={Math.min(206, Math.max(4, probe * 210))} cy={y(power)} r="3.5" fill="#ae481d" stroke="#fff" />
      </svg>
    </div>
  );
}

type Props = { showGrid: boolean; slotS: number; stepHz: number; bcHz: number; tcS: number };
export function StreetHeatmap({ showGrid, slotS, stepHz, bcHz, tcS }: Props) {
  const { street: s, update, save, saved } = useStreet();
  const [spanMHz, setSpanMHz] = useState(5);
  const still = s.speedKmh === 0;
  const spanM = Math.min(100, 8 * wavelengthM(s));
  const [x0, x1] = useProbeWindow(s.xM, spanM);
  const [f0, f1] = useProbeWindow(s.offsetMHz, spanMHz, true);
  const startM = still ? s.xM : x0;
  const lengthM = still ? 0 : spanM;
  const spanS = still ? 0.01 : spanM / (s.speedKmh / 3.6);
  const u = still ? 0.5 : (s.xM - x0) / spanM;
  const v = (s.offsetMHz - f0) / spanMHz;
  const power = fieldAt(s).power;
  const canvas = useRef<HTMLCanvasElement>(null);

  const grid = useMemo(
    () => streetGrid(s, startM, lengthM, (f0 + f1) / 2, spanMHz),
    [s.rays, s.freqGhz, startM, lengthM, f0, f1, spanMHz],
  );
  useEffect(() => {
    const ctx = canvas.current?.getContext('2d');
    if (!ctx) return;
    const { nT, nF, power } = grid;
    const image = ctx.createImageData(nT, nF);
    for (let i = 0; i < nT; i++)
      for (let j = 0; j < nF; j++) {
        const pos = ((nF - 1 - j) * nT + i) * 4;
        const c = heatColor(10 * Math.log10(power[i * nF + j]));
        image.data[pos] = c[0];
        image.data[pos + 1] = c[1];
        image.data[pos + 2] = c[2];
        image.data[pos + 3] = 255;
      }
    ctx.putImageData(image, 0, 0);
  }, [grid]);

  function probe(e: PointerEvent<HTMLDivElement>) {
    const { u, v } = fractions(e);
    update({ xM: startM + u * lengthM, offsetMHz: f1 - v * spanMHz });
  }
  const timeSlice = Array.from(grid.x, (x) => fieldAt(s, x).power);
  const freqSlice = Array.from(grid.f, (f) => fieldAt(s, s.xM, f).power);
  const dx = firstRecovery(grid.x, timeSlice, s.xM, power);
  const dfMHz = firstRecovery(grid.f, freqSlice, s.offsetMHz, power);
  const dt = slotS / spanS;
  const df = stepHz / (spanMHz * 1e6);
  const dense = dt < 0.025 || df < 0.025;
  const label = (f: number) => +f.toFixed(3) + ' MHz';

  return (
    <>
      <ProbeHeader s={s} />
      <div className="p12-note">
        拖动十字，比较同一点的两条切片。向右时间增加，向上频率升高。蓝色越深，接收越弱。网格只采有限个点，相邻两点间还可能有更深的谷。
      </div>
      <div className="p12-row">
        <button type="button" className="p12-tiny" onClick={() => update(lowestStreetSample(grid))}>找到图中最低采样点</button>
        <button type="button" className="p12-tiny" onClick={save} disabled={saved === s}>
          {saved === s ? '已存为全章对照' : saved ? '用此点更新全章对照' : '将此点存作全章对照'}
        </button>
        <button type="button" className="p12-tiny" onClick={() => update({xM: 0, offsetMHz: 0})}>回到原点和中心频率</button>
      </div>
      <div className="p12-row" style={{ justifyContent: 'space-between' }}>
        <span>{label(f1)}</span>
        <span
          style={{
            background: 'linear-gradient(to right,#284f96,#81bae2,#fff6dd,#eb9051)',
            width: 110,
            height: 10,
            borderRadius: 2,
          }}
        />
        <span>−28 → +6 dB</span>
      </div>
      <div
        className="p12-canvas"
        role="img"
        aria-label="共享街道的时频信道，横轴时间，纵轴频偏"
        onPointerDown={(e) => {
          e.currentTarget.setPointerCapture(e.pointerId);
          probe(e);
        }}
        onPointerMove={(e) => {
          if (e.currentTarget.hasPointerCapture(e.pointerId)) probe(e);
        }}
      >
        <canvas ref={canvas} width={grid.nT} height={grid.nF} style={{ aspectRatio: '1.9 / 1' }} />
        {showGrid && (
          <svg
            viewBox="0 0 400 200"
            style={{ position: 'absolute', inset: 0, height: '100%' }}
            preserveAspectRatio="none"
          >
            {dt >= 0.025 &&
              Array.from({ length: Math.floor(1 / dt) }, (_, i) => (
                <line
                  key={i}
                  stroke="#566a81"
                  strokeOpacity=".35"
                  x1={400 * dt * (i + 1)}
                  x2={400 * dt * (i + 1)}
                  y1="0"
                  y2="200"
                />
              ))}
            {df >= 0.025 &&
              Array.from({ length: Math.floor(1 / df) }, (_, i) => (
                <line
                  key={i}
                  stroke="#566a81"
                  strokeOpacity=".35"
                  y1={200 * df * (i + 1)}
                  y2={200 * df * (i + 1)}
                  x1="0"
                  x2="400"
                />
              ))}
            <rect
              x="1"
              y="1"
              width={Math.min(398, (400 * tcS) / spanS)}
              height={Math.min(198, (200 * bcHz) / (spanMHz * 1e6))}
              stroke="#364763"
              strokeWidth="1.8"
              strokeDasharray="5 2"
              fill="none"
            />
          </svg>
        )}
        <span className="p12-rail p12-v" style={{ left: u * 100 + '%' }} />
        <span className="p12-rail p12-h" style={{ bottom: v * 100 + '%' }} />
        <span className="p12-dot" style={{ left: u * 100 + '%', top: (1 - v) * 100 + '%' }} />
      </div>
      <div className="p12-row" style={{ justifyContent: 'space-between' }}>
        <span>{label(f0)}</span>
        <span>时间 0 → {(spanS * 1000).toFixed(2)} ms</span>
      </div>
      <div className="p12-row">
        <label className="p12-range">
          距窗口起点 <b>{(spanS * u * 1e3).toFixed(2)} ms</b>
          <input
            aria-label="热图探针时间"
            type="range"
            min={x0}
            max={x1}
            step="any"
            value={s.xM}
            disabled={still}
            onChange={(e) => update({ xM: +e.target.value })}
          />
        </label>
        <label className="p12-range">
          频偏 <b>{label(s.offsetMHz)}</b>
          <input
            aria-label="热图探针频偏"
            type="range"
            min={f0}
            max={f1}
            step="any"
            value={s.offsetMHz}
            onChange={(e) => update({ offsetMHz: +e.target.value })}
          />
        </label>
        <label className="p12-range">
          频率跨度 <b>{spanMHz} MHz</b>
          <input
            aria-label="热图频率跨度"
            type="range"
            min={0.5}
            max={20}
            step={0.5}
            value={spanMHz}
            onChange={(e) => setSpanMHz(+e.target.value)}
          />
        </label>
      </div>
      <div className="p12-split" style={{ gridTemplateColumns: 'repeat(2,minmax(0,1fr))' }}>
        <Trace title="横切 · S4 时间波形" values={timeSlice} power={power} probe={u} />
        <Trace title="纵切 · S3 频响" values={freqSlice} power={power} probe={v} />
      </div>
      <div className="p12-note">
        两条橙色虚线均为 −10 dB，0 dB 对应各径功率之和。
        {power >= RECOVERY_POWER ? '探针未低于门限。' : (
          <>
            从十字处量到首个回升至门限的采样点。
            固定频偏向右看，<strong>{still ? '车已停下，响应不变' : dx === null
              ? '窗口内未见回升至门限' : '约需 ' + +(3600 * dx / s.speedKmh).toPrecision(3) + ' ms'}</strong>。
            固定时刻向上看，<strong>{dfMHz === null
              ? '窗口内未见回升至门限' : '需升高约 ' + +dfMHz.toPrecision(3) + ' MHz'}</strong>。
          </>
        )}
        相干时间描述信道变化的快慢，不能直接当作这次低谷的持续时间。
      </div>
      <div className="p12-note">
        两图纵轴均为 −30 到 +10 dB。{still ? '停车时各时刻的响应相同。' : '横向走过 8λ。'}
        {showGrid && '虚线框为相干时间 × 相干带宽估计值，超出视窗时截断。'}
        {showGrid && dense && '网格过密的轴已隐藏。'} 切片按实际频偏、位置重新求和，热图按网格采样。
      </div>
    </>
  );
}
