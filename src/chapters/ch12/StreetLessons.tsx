import { useMemo, useState, type PointerEvent } from 'react';
import { annulusMass, capacity, capacityPower, shadowSample, streetProfile } from './insights.ts';
import { useStreet } from './StreetContext.tsx';
import { wavelengthM } from './channel.ts';
import { createRng } from '../../kernel/core/prng.ts';

const blue = '#176da6',
  orange = '#b45313',
  red = '#b23443',
  violet = '#6750a8',
  pale = '#cbdae4';
const rad = Math.PI / 180;
function series(n: number, point: (i: number) => number[]) {
  return Array.from({ length: n }, (_, i) =>
    point(i)
      .map((p) => p.toFixed(2))
      .join(','),
  ).join(' ');
}
function dragPoint(e: PointerEvent<SVGSVGElement>) {
  const svg = e.currentTarget;
  if (e.type === 'pointerdown') svg.setPointerCapture(e.pointerId);
  if (!svg.hasPointerCapture(e.pointerId)) return;
  return new DOMPoint(e.clientX, e.clientY).matrixTransform(svg.getScreenCTM()!.inverse());
}
function modes(items: string[], active: number, select: (i: number) => void) {
  return (
    <div className="st12-row">
      {items.map((label, i) => (
        <button type="button" key={label} aria-pressed={active === i} onClick={() => select(i)}>
          {label}
        </button>
      ))}
    </div>
  );
}

export function StreetChoice({ ask, options }: { ask: string; options: [string, string][] }) {
  const [picked, setPicked] = useState<number | null>(null);
  return (
    <div className="st12-copy st12-choice" data-no-math="true">
      <p><strong>{ask}</strong></p>
      <div className="st12-row" role="group" aria-label={ask}>
        {options.map(([text], i) => (
          <button type="button" key={text} aria-pressed={picked === i} onClick={() => setPicked(i)}>
            {text}
          </button>
        ))}
      </div>
      <output aria-live="polite">{picked === null ? '' : options[picked][1]}</output>
    </div>
  );
}

export function Walk() {
  const { street: s, update } = useStreet();
  const [deg, setDeg] = useState(-30);
  const [level, setLevel] = useState(0);
  const [width, setWidth] = useState(0);
  const [eirp, setEirp] = useState(30);
  const shadow = level ? shadowSample(deg) : 0;
  const values = useMemo(() => streetProfile(s, level === 2, width), [s, level, width]);
  const theta = deg * rad;
  const x = 183 + 133 * Math.cos(theta),
    y = 162 + 133 * Math.sin(theta);
  const move = (e: PointerEvent<SVGSVGElement>) => {
    const p = dragPoint(e);
    if (p) setDeg(Math.round(Math.atan2(p.y - 162, p.x - 183) / rad));
  };
  const yAt = (v: number) => Math.min(182, 68 - 4.9 * v);
  const wave = wavelengthM(s);
  const index = Math.round(((((s.xM / wave) % 8) + 8) % 8) * 40);
  const baseline = eirp - 20 * Math.log10((4 * Math.PI * s.distanceM) / wave);
  const rx = baseline - shadow;
  const clear = Array.from({ length: 120 }, (_, i) => baseline - (level ? shadowSample(i * 3) : 0)).filter(
    (v) => v >= -70,
  ).length;
  return (
    <figure className="st12-card" data-no-math="true">
      <figcaption>绕着基站走一圈，哪一段会接收不到？</figcaption>
      <div className="st12-grid">
        <div>
          <svg
            role="img"
            aria-label="距基站相同的测量圆，手机可沿圆周拖动"
            className="st12-drag"
            viewBox="0 0 366 325"
            onPointerDown={move}
            onPointerMove={move}
          >
            <circle cx="183" cy="162" r="133" fill="#fdfdfb" stroke="#dfebf2" strokeWidth="17" />
            <circle cx="183" cy="162" r="133" fill="none" stroke="#809fb1" strokeDasharray="6 5" />
            {level > 0 &&
              [-65, 0, 105, -160].map((a, i) => (
                <g key={a} transform={'rotate(' + a + ' 183 162)'}>
                  <rect x={245 - i * 4} y={138} width="29" height="54" rx="2" fill="#bccbd5" stroke="#8095a5" />
                  <rect x={241 - i * 4} y={134} width="29" height="54" rx="2" fill="#e5edf2" stroke="#8095a5" />
                  {[0, 1, 2, 3].map((k) => (
                    <path
                      key={k}
                      d={'M' + (246 - i * 4) + ' ' + (145 + 11 * k) + ' h18'}
                      stroke="#7e9ba9"
                      strokeWidth="4"
                    />
                  ))}
                </g>
              ))}
            {Array.from({ length: 120 }, (_, i) => {
              const a = i * 3 * rad;
              const db = level ? shadowSample(i * 3) : 0;
              return (
                <circle
                  key={i}
                  cx={183 + 133 * Math.cos(a)}
                  cy={162 + 133 * Math.sin(a)}
                  r="3.6"
                  fill={baseline - db < -70 ? red : db > 4 ? orange : blue}
                />
              );
            })}
            <line
              x1="183"
              y1="162"
              x2={x}
              y2={y}
              stroke={shadow > 10 ? red : blue}
              strokeWidth="2.4"
              strokeDasharray={shadow > 4 ? '4 3' : undefined}
            />
            <path
              d="M172 179 L183 143 L194 179 M177 167 H189 M173 178 H193 M173 143 q-6 5 0 11 M193 143 q6 5 0 11"
              fill="none"
              stroke="#254960"
              strokeWidth="3"
            />
            <text x="183" y="202" textAnchor="middle">
              基站
            </text>
            <g transform={'translate(' + x + ' ' + y + ')'}>
              <rect x="-11" y="-18" rx="5" width="22" height="36" fill="#243f5e" stroke="white" strokeWidth="2" />
              <rect x="-7" y="-13" width="14" height="21" rx="1" fill="#d1edfc" />
              <circle cy="12" r="1.7" fill="white" />
            </g>
          </svg>
          <label>
            拖动手机　{deg}° · 半径 {s.distanceM} m
            <input
              aria-label="测量圆方位"
              type="range"
              min="-180"
              max="180"
              value={deg}
              onChange={(e) => setDeg(+e.target.value)}
            />
          </label>
        </div>
        <div>
          {modes(['空地', '放回楼房', '放大到街边'], level, setLevel)}
          <p>
            {level === 0 ? '在空地沿圆周拖动。放回楼房后，转到' : '沿圆周转到'}{' '}
            <button type="button" onClick={() => setDeg(0)}>
              楼后 0°
            </button>
            ，再移到{' '}
            <button type="button" onClick={() => setDeg(45)}>
              路口 45°
            </button>
            。先看同一距离下的局部平均功率。
          </p>
          <div className="st12-read">
            {rx.toFixed(1)} dBm　<span>附加损耗 {shadow.toFixed(1)} dB</span>
          </div>
          <svg
            viewBox="0 0 398 210"
            role="img"
            aria-label={level === 2 ? '局部八个波长的相对功率' : '沿圆周接收功率偏离空地的变化'}
          >
            <text x="10" y="19">
              {level === 2 ? '局部功率 / dB　相对各径功率和' : '相对空地 / dB　沿圆周'}
            </text>
            {[0, -10, -20].map((t) => (
              <g key={t}>
                <text x="36" y={yAt(t) + 5} textAnchor="end">
                  {t}
                </text>
                <line x1="45" y1={yAt(t)} x2="380" y2={yAt(t)} stroke={pale} />
              </g>
            ))}
            {level !== 2 && -70 - baseline >= -23 && -70 - baseline < 8 && (
              <line
                x1="45"
                x2="380"
                y1={yAt(-70 - baseline)}
                y2={yAt(-70 - baseline)}
                stroke={red}
                strokeDasharray="5 4"
              />
            )}
            {level === 2 ? (
              <>
                <polyline
                  fill="none"
                  stroke={blue}
                  strokeWidth="2"
                  points={series(321, (i) => [45 + (335 * i) / 320, yAt(values[i])])}
                />
                {s.xM >= 0 && s.xM < 8 * wave && (
                  <circle cx={45 + (335 * index) / 320} cy={yAt(values[index])} fill={orange} r="5" />
                )}
              </>
            ) : (
              <>
                <polyline
                  fill="none"
                  stroke={blue}
                  strokeWidth="2.5"
                  points={series(361, (i) => [45 + (335 * i) / 360, yAt(level ? -shadowSample(i - 180) : 0)])}
                />
                <circle cx={45 + (335 * (deg + 180)) / 360} cy={yAt(-shadow)} r="5" fill={orange} />
              </>
            )}
            <text x="45" y="204">
              {level === 2 ? '0' : '−180°'}
            </text>
            <text x="380" y="204" textAnchor="end">
              {level === 2 ? '8 λ' : '180°'}
            </text>
          </svg>
          {level === 2 ? (
            <>
              <label>
                线性功率平均窗口　{width === 0 ? '单点' : (width / 20).toFixed(2) + ' λ'}
                <input
                  aria-label="局部平均窗口"
                  type="range"
                  min="0"
                  max="40"
                  value={width}
                  onChange={(e) => setWidth(+e.target.value)}
                />
              </label>
              <small>
                下图只放大一小段，使用全章共享的 {s.rays.length} 路来波。相对功率低于 −23 dB
                时贴底显示。沿街景物取静止近似。
              </small>
            </>
          ) : (
            <>
              <label>
                改变测量半径　{s.distanceM} m
                <input
                  aria-label="测量半径"
                  type="range"
                  min="20"
                  max={Math.max(1000, s.distanceM)}
                  step="1"
                  value={s.distanceM}
                  onChange={(e) => update({ distanceM: +e.target.value })}
                />
              </label>
              <label>
                等效全向辐射功率　{eirp} dBm
                <input
                  aria-label="基站等效全向辐射功率"
                  type="range"
                  min="20"
                  max="50"
                  value={eirp}
                  onChange={(e) => setEirp(+e.target.value)}
                />
              </label>
              <p>
                按 −70 dBm 门限，本圈 120 个位置有 <strong>{clear}</strong> 个达标（{(clear / 1.2).toFixed(1)}%）。
              </p>
              <small>
                接收增益 0 dBi。圆周红点低于门限，橙点达标但遮挡损耗超过 4
                dB。曲线红虚线表示接收门限，超出纵轴范围时隐藏。图中叠加的是示意遮挡，实际覆盖要靠测量校准。
              </small>
            </>
          )}
        </div>
      </div>
    </figure>
  );
}

const cloud = (() => {
  const rng = createRng(712);
  return Array.from({ length: 650 }, () => {
    const r = Math.sqrt(-2 * Math.log(1 - rng.next())),
      t = rng.next() * 2 * Math.PI;
    return { x: r * Math.cos(t), y: r * Math.sin(t), r };
  });
})();

export function Ring() {
  const [r, setR] = useState(0.25);
  const { mass, lo, hi, area } = annulusMass(r);
  const count = cloud.filter((p) => p.r >= lo && p.r < hi).length;
  const move = (e: PointerEvent<SVGSVGElement>) => {
    const p = dragPoint(e);
    if (p) setR(Math.max(0.1, Math.min(2.9, Math.round((Math.hypot(p.x - 153, p.y - 147) / 43) * 20) / 20)));
  };
  return (
    <figure className="st12-card" data-no-math="true">
      <figcaption>原点附近的点最密，最常见的长度也接近零吗？</figcaption>
      <div className="st12-grid">
        <svg
          role="img"
          className="st12-drag"
          viewBox="0 0 315 292"
          aria-label="拖动圆环，统计半径区间内的高斯样本"
          onPointerDown={move}
          onPointerMove={move}
        >
          <path d="M10 147 H301 M153 9 V283" stroke="#9eb5c5" />
          <text x="301" y="139">
            X
          </text>
          <text x="160" y="17">
            Y
          </text>
          <circle cx="153" cy="147" r={43 * r} stroke="#f9daae" strokeWidth="8.6" fill="none" />
          {cloud.map(({ x, y, r: pr }, i) => {
            const active = lo <= pr && pr < hi;
            return (
              <circle
                key={i}
                cx={153 + x * 43}
                cy={147 + y * 43}
                fill={active ? orange : blue}
                r={active ? 2.2 : 1.35}
                opacity={active ? 1 : 0.46}
              />
            );
          })}
          <line x1="153" y1="147" x2={153 + r * 43} y2="147" stroke={orange} strokeWidth="2" />
          <circle cx={153 + r * 43} cy="147" r="4" fill={orange} />
        </svg>
        <div>
          <p>
            每个点是一次合成相量的端点。保持环宽 0.20σ，只拖动半径。在半径翻倍时，环带面积和其中的点数都会翻倍吗？
          </p>
          <label>
            半径　{r.toFixed(2)} σ
            <input
              type="range"
              aria-label="高斯点云圆环半径"
              min=".1"
              max="2.9"
              step=".05"
              value={r}
              onChange={(e) => setR(+e.target.value)}
            />
          </label>
          <div className="st12-read">
            {count} / {cloud.length}　<span>理论概率 {(mass * 100).toFixed(2)}%</span>
          </div>
          <svg viewBox="0 0 366 134" role="img" aria-label="瑞利概率密度随半径先增后减">
            <text x="4" y="16">
              包络密度　横轴 r / σ
            </text>
            <line x1="10" y1="110" x2="345" y2="110" stroke={pale} />
            <rect
              x={10 + lo * 105}
              y={110 - r * Math.exp((-r * r) / 2) * 128}
              width="21"
              height={r * Math.exp((-r * r) / 2) * 128}
              fill="#f6c482"
            />
            <polyline
              fill="none"
              stroke={blue}
              strokeWidth="2.5"
              points={series(161, (i) => [10 + i * 2.1, 110 - (i / 50) * Math.exp(-(i * i) / 5000) * 128])}
            />
            {[0, 1, 2, 3].map((n) => (
              <text key={n} x={10 + n * 105} y="129" textAnchor="middle">
                {n}
              </text>
            ))}
          </svg>
          <small>
            环带面积 {area.toFixed(2)} σ²。小半径时环太窄小，大半径时点太稀疏。理论密度在 r = σ
            达到峰值。这里固定一组理想高斯散射样本，有限点数会有波动。
          </small>
        </div>
      </div>
    </figure>
  );
}

export function EchoIntro({ onApply }: { onApply: () => void }) {
  const [sent, setSent] = useState(false);
  const [mode, setMode] = useState(0);
  const [tau, setTau] = useState(1);
  const [df, setDf] = useState(0.5);
  const { change, street: s, save, saved } = useStreet();
  const alpha = mode ? -2 * Math.PI * tau * df : 0;
  const gain = (f: number) => (mode === 2 ? 1 + Math.cos(2 * Math.PI * tau * f) : 1);
  const env = (x: number) => Math.exp(-0.5 * (x / 0.082) ** 2);
  return (
    <figure className="st12-card" data-no-math="true">
      <figcaption>让原脉冲晚到，或保留原脉冲再添一个回波</figcaption>
      {modes(['原脉冲', '整体迟到', '直达加回波'], mode, setMode)}
      <div className="st12-grid">
        <svg viewBox="0 0 392 290" role="img" aria-label="同一时延的脉冲包络和随频偏变化的相对功率">
          <text x="7" y="18">
            各路脉冲包络
          </text>
          <line x1="16" y1="94" x2="370" y2="94" stroke={pale} />
          {[0, 1].map((i) => (
            <polyline
              key={i}
              fill="none"
              strokeWidth="2.8"
              stroke={i ? orange : blue}
              opacity={(mode === 1 && !i) || (mode === 0 && i) ? 0.12 : 1}
              points={series(361, (j) => [14 + j, 94 - 58 * env((j - 38) / 136 - tau * i)])}
            />
          ))}
          {[0, 1, 2].map((i) => (
            <text key={i} x={52 + i * 136} y="114" textAnchor="middle">
              {i} μs
            </text>
          ))}
          <text x="7" y="155">
            相对功率　各径功率和为 1
          </text>
          {[0, 1, 2].map((i) => (
            <g key={i}>
              <line x1="40" y1={258 - 40 * i} x2="366" y2={258 - 40 * i} stroke={pale} />
              <text x="19" y={263 - 40 * i}>
                {i}
              </text>
            </g>
          ))}
          <polyline
            strokeWidth="2.6"
            fill="none"
            stroke={violet}
            points={series(301, (i) => [40 + (326 * i) / 300, 258 - 40 * gain(i / 150)])}
          />
          <circle cx={40 + 163 * df} cy={258 - 40 * gain(df)} r="5" fill={orange} />
          <text x="39" y="282">
            0
          </text>
          <text x="203" y="282" textAnchor="middle">
            1 MHz
          </text>
          <text x="368" y="282" textAnchor="end">
            2 MHz
          </text>
        </svg>
        <div>
          <label>
            延迟　{tau.toFixed(2)} μs
            <input
              type="range"
              aria-label="副本延迟"
              step=".05"
              min=".25"
              max="2"
              value={tau}
              onChange={(e) => setTau(+e.target.value)}
            />
          </label>
          <label>
            探针频偏　{df.toFixed(2)} MHz
            <input
              type="range"
              min="0"
              max="2"
              step=".01"
              aria-label="回波频偏"
              value={df}
              onChange={(e) => setDf(+e.target.value)}
            />
          </label>
          <div className="st12-read">
            功率 × {gain(df).toFixed(3)}　<span>相移 {(alpha / rad).toFixed(0)}°</span>
          </div>
          <p>
            {mode === 0
              ? '先选“整体迟到”，观察下图的高度。'
              : mode === 1
                ? '相位有变化，单个副本的幅度不变。现在保留直达波，再加一个等强副本。'
                : '两路在中心同相。把频偏从 0.50 MHz 调到 1 MHz，想想为什么仅仅调频就能恢复信号。'}
          </p>
          <div className="st12-row">
            <button
              type="button"
              onClick={() => {
                setMode(2);
                setTau(1);
                setDf(0.5);
              }}
            >
              还原 1 μs 双径
            </button>
            <button
              type="button"
              disabled={mode !== 2}
              onClick={() => {
                if (!saved) save();
                change({
                  ...s,
                  xM: 0,
                  offsetMHz: df,
                  rays: [
                    { id: 1, amp: 1, phaseDeg: 0, angleDeg: 0, delayNs: 0 },
                    { id: 2, amp: 1, phaseDeg: 0, angleDeg: 180, delayNs: tau * 1000 },
                  ],
                });
                onApply();
                setSent(true);
              }}
            >
              把双径和探针送到 S3
            </button>
            {sent &&
              mode === 2 &&
              s.rays.length === 2 &&
              s.rays[1].delayNs === tau * 1000 &&
              s.offsetMHz === df && <span role="status">已同步，可在 S3 对照曲线。</span>}
          </div>
          <small>
            上图分开画出各路到达的时刻。下图以中心频率为起点扫频。送入街道后，两路从前后方到达，位置归零。
          </small>
        </div>
      </div>
    </figure>
  );
}

export function Direction() {
  const { street: s, update } = useStreet();
  const [a, setA] = useState(0);
  const x = Math.cos(a * rad),
    y = -Math.sin(a * rad);
  const fd = (s.speedKmh / 3.6 / wavelengthM(s)) * x;
  const move = (e: PointerEvent<SVGSVGElement>) => {
    const p = dragPoint(e);
    if (p) setA(Math.round(Math.atan2(Math.max(0, 191 - p.y), p.x - 157) / rad));
  };
  return (
    <figure className="st12-card" data-no-math="true">
      <figcaption>速度相同，迎着来波与横穿来波有什么区别？</figcaption>
      <div className="st12-grid">
        <svg
          className="st12-drag"
          viewBox="0 0 314 246"
          role="img"
          aria-label="拖动来波源，观察沿速度方向的投影"
          onPointerDown={move}
          onPointerMove={move}
        >
          <path d="M37 191 A120 120 0 0 1 277 191" fill="none" stroke={pale} strokeDasharray="5 4" />
          <g transform={'rotate(' + -a + ' 157 191)'}>
            {[0, 1, 2, 3].map((i) => (
              <line key={i} x1={180 + i * 22} x2={180 + i * 22} y1="166" y2="216" stroke={blue} strokeWidth="2" />
            ))}
          </g>
          <path d="M157 191 H290 l-10 -6 m10 6 l-10 6" stroke={orange} fill="none" strokeWidth="3" />
          <path
            d={'M157 191 l' + 120 * x + ' ' + 120 * y + ' v' + -120 * y}
            stroke={blue}
            fill="none"
            strokeDasharray="5 3"
          />
          <circle cx={157 + 120 * x} cy={191 + 120 * y} r="9" fill={blue} />
          <circle cx="157" cy="191" r="6" fill="#2c384a" />
          <text x="157" y="21" textAnchor="middle" fill={blue}>
            蓝点指向来波源
          </text>
          <text x="155" y="233" textAnchor="middle">
            接收机向右行驶 →
          </text>
        </svg>
        <div>
          {modes(['迎面', '横向', '远离'], [0, 90, 180].indexOf(a), (i) => setA(90 * i))}
          <label>
            单路来波方位　{a}°
            <input type="range" min="0" max="180" value={a} onChange={(e) => setA(+e.target.value)} />
          </label>
          <div className="st12-read">
            {Math.abs(fd) < 1e-8 ? '0.0' : fd.toFixed(1)} Hz　
            <span>
              {s.freqGhz} GHz · {s.speedKmh} km/h
            </span>
          </div>
          <p>
            蓝线是等相位面。沿着蓝线走，这一路的相位就不随位移而变。若另一路从前方到达，两路还会保持固定的相位差吗？
          </p>
          <div className="st12-row">
            {[30, 60].map((v) => (
              <button
                type="button"
                key={v}
                aria-pressed={s.speedKmh === v}
                onClick={() => update({ speedKmh: v })}
              >
                {v} km/h
              </button>
            ))}
          </div>
          <small>这里单独考察一条平面波。只与全章共用载频和车速，转动蓝点不会改写已设计的来波。</small>
        </div>
      </div>
    </figure>
  );
}

export function CapacityLab() {
  const { street: s, update } = useStreet();
  const [rx, setRx] = useState(-84);
  const [lock, setLock] = useState(0);
  const [bw, setBw] = useState(20);
  const [copied, setCopied] = useState(false);
  const power = (b: number) => capacityPower(rx, b, lock === 1);
  const restorePower = (bandwidth: 20 | 400) => {
    setRx(-84);
    setLock(0);
    setBw(bandwidth);
    setCopied(false);
  };
  const at = (b: number) => capacity(b, power(b));
  const c = at(bw);
  const otherPower = capacityPower(rx, bw, lock !== 1);
  const other = capacity(bw, otherPower);
  const scale = lock === 1 ? at(400).rate : Math.max(1, c.limit);
  const top = Math.max(scale, at(400).rate);
  return (
    <figure className="st12-card" id="street-capacity" data-no-math="true">
      <figcaption>在同一张图上分清带宽、功率和容量</figcaption>
      <div className="st12-grid">
        <div>
          <svg viewBox="0 0 400 248" role="img" aria-label="理想容量随带宽变化的曲线">
            <text x="2" y="18">
              容量 / Mbit/s
            </text>
            <path d="M54 40 V211 H385" stroke={pale} fill="none" />
            {[0, 0.5, 1].map((t) => (
              <text key={t} x="47" y={216 - 166 * t} textAnchor="end">
                {(t * top).toFixed(0)}
              </text>
            ))}
            {[20, 100, 200, 400].map((b) => (
              <text key={b} x={54 + b * 0.8} y="235" textAnchor="middle">
                {b}
              </text>
            ))}
            <text x="374" y="18" textAnchor="end">
              带宽 / MHz
            </text>
            {!lock && <path d="M54 45 H379" stroke={orange} strokeDasharray="6 5" fill="none" />}
            <polyline
              fill="none"
              stroke={blue}
              strokeWidth="3"
              points={'54,211 ' + series(400, (i) => [54 + 0.8 * (1 + i), 211 - (166 * at(i + 1).rate) / top])}
            />
            <circle cx={54 + 0.8 * bw} cy={211 - (166 * c.rate) / top} fill={orange} r="6" />
          </svg>
          <div className="st12-read">
            {c.rate.toFixed(2)} Mbit/s　<span>信噪比 {c.snrDb.toFixed(2)} dB</span>
          </div>
          <small>
            噪声 {c.noiseDbm.toFixed(2)} dBm　接收功率 {power(bw).toFixed(2)} dBm　噪声系数 7 dB
          </small>
          <small>
            20 MHz 时为 {at(20).rate.toFixed(2)} Mbit/s。当前容量是它的 {(c.rate / at(20).rate).toFixed(2)} 倍，
            接收功率是它的 {(10 ** ((power(bw) - rx) / 10)).toFixed(2)} 倍。
          </small>
        </div>
        <div>
          {modes(['固定接收功率', '固定信噪比'], lock, (i) => {
            setLock(i);
            setCopied(false);
          })}
          <label>
            带宽　{bw} MHz
            <input
              type="range"
              min="1"
              max="400"
              step="1"
              aria-label="容量实验带宽"
              value={bw}
              onChange={(e) => {
                setBw(+e.target.value);
                setCopied(false);
              }}
            />
          </label>
          <label>
            {lock ? '20 MHz 时的接收功率' : '接收总功率'}　{rx} dBm
            <input
              type="range"
              min="-100"
              max="-70"
              aria-label="接收总功率"
              value={rx}
              onChange={(e) => setRx(+e.target.value)}
            />
          </label>
          {bw !== 20 && <small>
            同为 {bw} MHz，若{lock ? '固定接收功率' : '维持 20 MHz 时的信噪比'}，
            接收功率为 <b>{otherPower.toFixed(2)} dBm</b>，容量为 <b>{other.rate.toFixed(2)} Mbit/s</b>。
          </small>}
          <p>
            {lock
              ? '为维持同一信噪比，带宽加倍，接收功率也要加倍。请留意功率读数。'
              : '橙色虚线是带宽趋于无穷时的极限 ' + c.limit.toFixed(1) + ' Mbit/s。增大带宽也会接收更多噪声。'}
          </p>
          <div className="st12-row">
            {[20, 40, 400].map((b) => (
              <button
                type="button"
                key={b}
                aria-pressed={bw === b}
                onClick={() => {
                  setBw(b);
                  setCopied(false);
                }}
              >
                {b} MHz
              </button>
            ))}
            <button type="button" onClick={() => restorePower(20)}>复位容量实验</button>
            <button type="button" onClick={() => restorePower(400)}
              aria-pressed={!lock && rx === -84 && bw === 400}>核对下题 · −84 dBm，400 MHz</button>
            <button
              type="button"
              onClick={() => {
                update({ bandwidthMHz: bw });
                setCopied(true);
              }}
            >
              {copied && s.bandwidthMHz === bw ? '已同步 ' + bw + ' MHz' : '把带宽用于街道'}
            </button>
          </div>
          <small>
            平坦加性白高斯噪声信道的理想上限，采用 −174 dBm/Hz 的室温噪声谱密度。这里单独调接收功率，S8
            会从天线与损耗重新算它。
          </small>
        </div>
      </div>
    </figure>
  );
}
