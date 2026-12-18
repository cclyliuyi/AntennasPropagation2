import { useMemo } from 'react';
import { fieldAt, rayPhaseDeg, wavelengthM, type Ray, type Street } from '../../chapters/ch12/channel.ts';
import { Arrow, rayColors, scrub, sumColor } from './ScatterIntro.tsx';
import { dbLabel, rad, scanStreet, streetChain, toDb, type Segment } from './ScatterModel.tsx';

const col = (r: Ray) =>
  r.direct ? '#10715c' : rayColors[(Math.abs(r.id) + rayColors.length - 1) % rayColors.length];
const marker = '#a73650';
const name = (r: Ray) => (r.direct ? '直射' : '路径 ' + r.id);

export function ChainView({
  steps,
  cloud,
  threshold,
  selected,
  select,
  ghost,
}: {
  steps: Segment[];
  ghost?: { x: number; y: number }[] | null;
  cloud?: { x: number; y: number; db: number }[];
  threshold?: number;
  selected?: number;
  select?: (id: number) => void;
}) {
  const last = steps.at(-1)!;
  const size = Math.max(cloud ? 2.65 : 1.55, ...steps.map((st) => Math.hypot(st.x, st.y)));
  const scale = 119 / size;
  const reach = Math.hypot(last.x, last.y);
  const arrowEnd = reach < 1e-12 ? 0 : reach;
  const stride = Math.max(1, Math.ceil((cloud?.length ?? 0) / 800));
  return (
    <svg
      viewBox="0 0 318 300"
      role="img"
      aria-label={cloud ? '复平面端点云和本次相量和' : '复平面路径顺序首尾相接，红箭头为合场'}
    >
      <g transform="translate(159 143)">
        <circle r={scale} stroke="#9cb6c7" strokeDasharray="4 4" fill="#f4f8fc" />
        <path d="M-139 0H139M0 -132V132" stroke="#b2c6d4" />
        <text x="146" y="5" textAnchor="middle">
          I
        </text>
        <text x="9" y="-116">
          Q
        </text>
        <text x={scale + 1} y="18" textAnchor="middle" fontSize="13">
          1
        </text>
        {threshold !== undefined && (
          <circle
            r={scale * 10 ** (threshold / 20)}
            stroke={marker}
            strokeDasharray="4 2"
            fill="#f7b9b5"
            fillOpacity="0.2"
          />
        )}
        {ghost?.map((pt, i) =>
          i % stride === 0 ? (
            <circle key={i} cx={scale * pt.x} cy={-scale * pt.y} r={1.75} fill="#3a536a" fillOpacity=".17" />
          ) : null,
        )}
        {cloud?.map((pt, i) =>
          i % stride === 0 ? (
            <circle
              key={i}
              cx={scale * pt.x}
              cy={-scale * pt.y}
              r={pt.db < threshold! ? 2.5 : 1.8}
              fill={pt.db < threshold! ? marker : '#186aaa'}
              fillOpacity={pt.db < threshold! ? 0.88 : 0.31}
            />
          ) : null,
        )}
        <Arrow x={0} y={0} dx={scale * last.x} dy={-scale * last.y} color={sumColor} w={5} dotted />
        {steps.map(({ x0, y0, x, y, ray }) => (
          <g
            key={ray.id}
            onClick={select ? () => select(ray.id) : undefined}
            style={{ cursor: select ? 'pointer' : undefined }}
            opacity={selected === undefined || selected === ray.id ? 1 : 0.65}
          >
            <title>{name(ray)}</title>
            <Arrow
              x={scale * x0}
              y={-scale * y0}
              dx={scale * (x - x0)}
              dy={-scale * (y - y0)}
              color={col(ray)}
              w={ray.id === selected || ray.direct ? 3.6 : 2}
            />
            {reach < 1e-10 && steps.length === 2 && (
              <Arrow
                x={scale * (x0 * 0.4 + x * 0.6)}
                y={-scale * (y0 * 0.4 + y * 0.6)}
                dx={scale * (x - x0) * 0.2}
                dy={-scale * (y - y0) * 0.2}
                color={col(ray)}
                w={3.2}
              />
            )}
            {select && (
              <line
                x1={scale * x0}
                y1={-scale * y0}
                x2={scale * x}
                y2={-scale * y}
                stroke="transparent"
                strokeWidth="12"
              />
            )}
          </g>
        ))}
        {last.ray.direct && (
          <circle cx={scale * last.x0} cy={-scale * last.y0} r="4" fill="white" stroke="#10715c" strokeWidth="2">
            <title>散射合成点，从这里再加一次直达相量</title>
          </circle>
        )}
        <circle r="2.5" fill="#254361" />
        <circle cx={scale * last.x} cy={-scale * last.y} r="5" fill={sumColor} stroke="white" strokeWidth="1.5" />
      </g>
      <text x="159" y="291" textAnchor="middle" fontSize="14" fill={sumColor}>
        合场 |h| = {arrowEnd.toFixed(3)}　{dbLabel(toDb(arrowEnd ** 2))}
      </text>
    </svg>
  );
}

function AngleView({
  street,
  selected,
  select,
}: {
  street: Street;
  selected: number;
  select: (id: number) => void;
}) {
  return (
    <svg viewBox="0 0 318 300" role="img" aria-label="手机在中央，角度从右方逆时针量到来波所在的方向">
      <g transform="translate(159 143)">
        <circle r="104" fill="#edf4f9" stroke="#c0d2e0" />
        <circle r="68" fill="none" stroke="#b8cbd6" strokeDasharray="4 4" />
        <path d="M-106 0H106M0 -106V106" stroke="#afc3d1" />
        <text x="115" y="6">
          0°
        </text>
        <text x="-115" y="6" textAnchor="end">
          180°
        </text>
        <text x="0" y="-116" textAnchor="middle">
          90°
        </text>
        <text x="0" y="128" textAnchor="middle">
          270°
        </text>
        {[...street.rays]
          .sort((a, b) => Number(a.id === selected) - Number(b.id === selected))
          .map((r) => {
            const c = Math.cos(r.angleDeg * rad),
              s = Math.sin(r.angleDeg * rad);
            return (
              <g
                key={r.id}
                onClick={() => select(r.id)}
                style={{ cursor: 'pointer' }}
                opacity={selected === r.id ? 1 : 0.6}
              >
                <title>
                  {name(r)} · {r.angleDeg.toFixed(1)}°
                </title>
                <line x1={c * 18} y1={-s * 18} x2={c * 106} y2={-s * 106} stroke="transparent" strokeWidth="13" />
                <Arrow
                  x={102 * c}
                  y={-102 * s}
                  dx={-81 * c}
                  dy={81 * s}
                  color={col(r)}
                  w={selected === r.id ? 4 : 2}
                />
                <circle cx={102 * c} cy={-102 * s} r={selected === r.id ? 6 : 3} fill={col(r)} />
              </g>
            );
          })}
        <rect x="-10" y="-17" width="20" height="34" rx="4" fill="#204665" stroke="white" strokeWidth="2" />
        <rect x="-6" y="-12" width="12" height="21" rx="2" fill="white" />
      </g>
      <text x="159" y="291" textAnchor="middle" fontSize="14">
        朝右移动　→
      </text>
    </svg>
  );
}

type Controls = { street: Street; update: (patch: Partial<Street>) => void };
type EditorProps = Controls & { selected: Ray; select: (id: number) => void; add: () => void; remove: () => void };
export function StreetPanel({ street, update, selected: r, select, add, remove }: EditorProps) {
  const patch = (part: Partial<Ray>) =>
    update({ rays: street.rays.map((v) => (v.id === r.id ? { ...v, ...part } : v)) });
  const phase = rayPhaseDeg(street, r);
  const wrapped = Math.atan2(Math.sin(phase * rad), Math.cos(phase * rad)) / rad;
  const knobs: [
    keyof Pick<Ray, 'amp' | 'phaseDeg' | 'angleDeg' | 'delayNs'>,
    string,
    number,
    number,
    number,
    string,
  ][] = [
    ['amp', '相对场幅', 0.01, r.direct ? 10 : 2, 0.01, ''],
    ['angleDeg', '来波方位', 0, 360, 1, '°'],
    ['phaseDeg', '起点初相', 0, 360, 1, '°'],
    ['delayNs', '超额时延', 0, 2000, 1, ' ns'],
  ];
  return (
    <>
      <div className="sc-editor">
        <div>
          <div className="sc-row">
            <strong>来波方位</strong>
            <small>点箭头选路径</small>
          </div>
          <AngleView street={street} selected={r.id} select={select} />
        </div>
        <div>
          <div className="sc-row">
            <strong>相量首尾相接</strong>
            <small>{street.rays.some(ray => ray.direct) ? '空心点为散射合成点，绿箭头为直达' : '单位圆为虚线'}</small>
          </div>
          <ChainView steps={streetChain(street)} selected={r.id} select={select} />
        </div>
        <div>
          <div className="sc-tools">
            <select aria-label="选择要编辑的路径" value={r.id} onChange={(e) => select(+e.target.value)}>
              {street.rays.map((ray) => (
                <option key={ray.id} value={ray.id}>
                  {name(ray)}
                </option>
              ))}
            </select>
            <button type="button" onClick={add} disabled={street.rays.filter((v) => !v.direct).length >= 64}>
              加一条
            </button>
            <button
              type="button"
              onClick={remove}
              disabled={!r.direct && street.rays.filter((v) => !v.direct).length <= 1}
            >
              移除
            </button>
          </div>
          <div style={{ color: col(r) }}>此处相位 {wrapped.toFixed(1)}°</div>
          {knobs.map(([key, label, min, max, step, unit]) => (
            <label key={key} className="sc-range">
              {label}
              <output>
                {Number(r[key].toFixed(3))}
                {unit}
              </output>
              <input
                type="range"
                min={Math.min(min, Math.floor(r[key]))}
                max={Math.max(max, Math.ceil(r[key]))}
                step={step}
                value={r[key]}
                aria-label={label}
                onChange={(e) => patch({ [key]: +e.target.value })}
              />
            </label>
          ))}
        </div>
      </div>
      <small>
        方位指向来波源，由行进方向逆时针量起。初相取起点处的中心频率，相对场幅按同一参考给出。
        {street.offsetMHz === 0
          ? '当前频偏为 0，单改时延不会改变中心频率处的相位。到 12.3 扫频，看同一条路的时延怎样影响凹口。'
          : '当前频偏 ' + street.offsetMHz.toFixed(3) + ' MHz，时延也会改变相位。'}
      </small>
      <RouteTrace street={street} update={update} />
    </>
  );
}

function RouteTrace({ street: s, update }: Controls) {
  const lambda = wavelengthM(s);
  const u = s.xM / lambda;
  const { rays, offsetMHz, freqGhz } = s;
  const trace = useMemo(() => scanStreet(s), [rays, offsetMHz, freqGhz]);
  const here = toDb(fieldAt(s).power);
  const x = (v: number) => 48 + v * 40;
  const y = (v: number) => 12 + 2.4 * (20 - Math.max(-40, Math.min(20, v)));
  const move = (v: number) => update({ xM: v * lambda });
  return (
    <div className="sc-route">
      <div className="sc-row">
        <strong>沿街扫描 16 λ · {(16 * lambda).toFixed(2)} m</strong>
        <span>
          {trace.spacing !== null
            ? '−10 dB 以下相邻谷底平均相隔 ' +
              trace.spacing.toFixed(2) +
              ' λ（' +
              (trace.spacing * lambda * 100).toFixed(2) +
              ' cm）'
            : '低于 −10 dB 的谷底不足两个'}
        </span>
      </div>
      <svg
        viewBox="0 0 710 190"
        className="sc-grab"
        role="img"
        aria-label="空间扫描快衰落曲线，拖动选位置"
        {...scrub(x(0), x(16), (t) => move(Math.round(t * 1600) / 100))}
      >
        {[20, 0, -10, -20, -40].map((db) => (
          <g key={db}>
            <line
              x1={x(0)}
              x2={x(16)}
              y1={y(db)}
              y2={y(db)}
              stroke={db === -10 ? marker : '#cadeeb'}
              strokeDasharray="5 4"
            />
            <text x="40" y={y(db) + 5} fontSize="15" textAnchor="end">
              {db}
            </text>
          </g>
        ))}
        {[0, 2, 4, 6, 8, 10, 12, 14, 16].map((v) => (
          <text key={v} fontSize="16" x={x(v)} y="180" textAnchor="middle">
            {v}λ
          </text>
        ))}
        <polyline
          points={trace.dots.map((p) => x(p.u).toFixed(2) + ',' + y(p.db).toFixed(1)).join(' ')}
          stroke="#176aa4"
          strokeWidth="1.5"
          fill="none"
        />
        {u >= 0 && u <= 16 && (
          <g>
            <line x1={x(u)} x2={x(u)} y1="12" y2="156" stroke={marker} />
            <circle cx={x(u)} cy={y(here)} r="5" fill={marker} stroke="white" strokeWidth="1.6" />
          </g>
        )}
      </svg>
      <label className="sc-range">
        手机位置{' '}
        <output>
          {u.toFixed(3)} λ · {(100 * s.xM).toFixed(2)} cm · {dbLabel(here)}
        </output>
        <input
          type="range"
          aria-label="空间扫描位置"
          min="0"
          max="16"
          step="0.005"
          value={Math.min(16, Math.max(0, u))}
          onChange={(e) => move(+e.target.value)}
        />
      </label>
      <div className="sc-tools">
        <button type="button" onClick={() => move(0)}>
          回到起点
        </button>
        {trace.dips.length > 0 && (
          <button type="button" onClick={() => move((trace.dips.find((p) => p.u > u + 1e-7) ?? trace.dips[0]).u)}>
            下一个深谷
          </button>
        )}
        {[0.9, 3.5, 28].map((f) => (
          <button
            key={f}
            type="button"
            aria-pressed={s.freqGhz === f}
            onClick={() => update({ freqGhz: f, xM: (s.xM * s.freqGhz) / f })}
          >
            {f === 0.9 ? '900 MHz' : f + ' GHz'}
          </button>
        ))}
      </div>
      <small>
        纵轴为相对各路功率和的分贝数，绘图下限 −40 dB。谷底按每波长 48 点估算。换频时保持 x/λ
        与初相，更新全章载频和物理位置。
      </small>
    </div>
  );
}
