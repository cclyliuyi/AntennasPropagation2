import { useState, type PointerEvent } from 'react';
import type { PhaseQuantBits } from '../../kernel/channel/ris.ts';
import { dbLabel, useStreet } from '../../chapters/ch12/StreetContext.tsx';
import { fieldAt } from '../../chapters/ch12/channel.ts';
import { focusPanel, panelField, type Surface } from './risPhases.ts';

const rad = Math.PI / 180;
const modes = [
  ['wall', '普通墙面'],
  ['metal', '金属平板'],
  ['ris', '可调反射面'],
] as const;

export function CornerPanel() {
  const { street } = useStreet();
  const [surface, setSurface] = useState<Surface>('metal');
  const [angle, setAngle] = useState(0);
  const [tilt, setTilt] = useState(0);
  const [commands, setCommands] = useState<number[]>(() => Array(8).fill(0));
  const [selected, setSelected] = useState(1);
  const [bits, setBits] = useState<PhaseQuantBits>(0);
  const [common, setCommon] = useState(0);
  const { cells, power, re, im } = panelField(angle, tilt, commands, surface, bits);
  const onRis = surface === 'ris';
  const point = (a: number, r: number) => [136 + r * Math.sin(a * rad), 27 + r * Math.cos(a * rad)];
  const [x, y] = point(angle, 135);
  const [sx, sy] = point(-30, 130);
  const [mx, my] = point(30 + 2 * tilt, 135);
  const f = fieldAt(street);
  const phi = common * rad;
  const total =
    (f.re + 0.5 * (re * Math.cos(phi) - im * Math.sin(phi))) ** 2 +
    (f.im + 0.5 * (im * Math.cos(phi) + re * Math.sin(phi))) ** 2;
  const parallel = (Math.atan2(f.im, f.re) / rad - Math.atan2(im, re) / rad + 360) % 360;
  function dragPhone(e: PointerEvent<SVGSVGElement>) {
    const inv = e.currentTarget.getScreenCTM()?.inverse();
    if (!inv) return;
    const pt = new DOMPoint(e.clientX, e.clientY).matrixTransform(inv);
    setAngle(Math.max(0, Math.min(68, Math.round(Math.atan2(pt.x - 136, pt.y - 27) / rad))));
  }
  function reset() {
    setSurface('metal');
    setAngle(0);
    setTilt(0);
    setCommands(Array(8).fill(0));
    setSelected(1);
    setBits(0);
    setCommon(0);
  }
  return (
    <div className="last12" data-no-math="true">
      <div className="last12-heading">
        <strong>把镜面反射转到手机所在的方向</strong>
        <button type="button" className="chip-btn" onClick={reset}>
          恢复街角
        </button>
      </div>
      <div className="last12-buttons">
        {modes.map(([k, name]) => (
          <button
            type="button"
            key={k}
            className="chip-btn"
            aria-pressed={surface === k}
            onClick={() => setSurface(k)}
          >
            {name}
          </button>
        ))}
        <button
          type="button"
          className="chip-btn"
          onClick={() => {
            setSurface('ris');
            setCommands(focusPanel(angle, tilt));
          }}
        >
          逐元对准手机
        </button>
        {[0,30].map(a => <button type="button" className="chip-btn" key={a}
          aria-pressed={angle === a} onClick={() => setAngle(a)}>只移动手机到 {a}°</button>)}
      </div>
      <p className="last12-note">
        先看八个箭头为什么相互抵消。点“逐元对准手机”，再移动手机，移相器仍保持原来的设置。
      </p>
      <div className="last12-split">
        <div>
          <svg
            className="last12-corner"
            role="img"
            aria-label="街角俯视示意。可拖动蓝色手机，或用下方滑块调方向"
            viewBox="0 0 310 184"
            onPointerDown={(e) => {
              e.currentTarget.setPointerCapture(e.pointerId);
              dragPhone(e);
            }}
            onPointerMove={(e) => {
              if (e.currentTarget.hasPointerCapture(e.pointerId)) dragPhone(e);
            }}
          >
            <rect width={310} height={184} fill="#f4f8fb" rx={6} />
            <path d="M0 21H74V92H0ZM165 180V150H219V100H310V184Z" fill="#e0e7ea" />
            <line x1={sx} y1={sy} x2="136" y2="27" stroke="#336797" strokeWidth="2" />
            <line x1="136" y1="27" x2={mx} y2={my} stroke="#b76531" strokeWidth="2" strokeDasharray="4 3" />
            <line x1="136" y1="27" x2={x} y2={y} stroke="#235990" strokeWidth="3" opacity={0.22 + power * 0.78} />
            <g transform={'rotate(' + -tilt + ' 136 27)'}>
              <line x1="136" y1="27" x2="136" y2="101" stroke="#758393" strokeDasharray="2 4" />
              {cells.map((c, i) => (
                <rect
                  key={i}
                  x={88 + i * 12}
                  y="19"
                  width="10"
                  height="8"
                  rx="1"
                  fill={onRis ? (i === selected ? '#b85d2e' : '#5a6eb1') : '#586877'}
                />
              ))}
            </g>
            <path d="M136 162A135 135 0 0 0 261.17 77.57" fill="none" stroke="#7289a2" strokeDasharray="3 3" />
            <circle cx={sx} cy={sy} r="6" fill="#325e8c" />
            <rect
              x={x - 6}
              y={y - 10}
              width="12"
              height="20"
              rx="3"
              fill="#176baf"
              stroke="white"
              strokeWidth="2"
            />
            <g fill="#29455c" fontSize="12.5">
              <text x="16" y="146">
                基站
              </text>
              <text x="194" y="21" fill="#945025">
                虚线 · 镜面方向
              </text>
              <text x="14" y="50">
                八单元
              </text>
              <text x="14" y="68">
                反射面
              </text>
              <text x={x + 10} y={y + 6}>
                手机
              </text>
            </g>
          </svg>
          <label className="ctrl-label">
            手机相对原法线的方向 {angle}°
            <input
              type="range"
              min="0"
              max="68"
              step="1"
              value={angle}
              onChange={(e) => setAngle(+e.target.value)}
            />
          </label>
          <label className="ctrl-label">
            转动反射面 {tilt}° · 镜面方向 {30 + 2 * tilt}°
            <input
              type="range"
              min="-15"
              max="15"
              step="1"
              value={tilt}
              onChange={(e) => setTilt(+e.target.value)}
            />
          </label>
        </div>
        <div>
          <div className="last12-between">
            <b>到达手机的八个分量</b>
            <strong>{dbLabel(power)} · {(100 * power).toFixed(2)}%</strong>
          </div>
          <div className="last12-cells">
            {cells.map((c, i) => (
              <button
                type="button"
                key={i}
                aria-pressed={selected === i}
                aria-label={'选中单元 ' + (i + 1)}
                onClick={() => setSelected(i)}
              >
                <svg viewBox="0 0 46 46">
                  <circle cx="23" cy="23" r="21" stroke="#d1dbe3" fill="white" />
                  <path d="M4 23H42M23 4V42" stroke="#dde4e9" />
                  <g transform={'rotate(' + -c.angle + ' 23 23)'}>
                    <path
                      d="M23 23H38M33 18L38 23L33 28"
                      fill="none"
                      stroke={selected === i ? '#ab4d21' : '#276899'}
                      strokeWidth="2.3"
                    />
                  </g>
                </svg>
                <span>
                  {i + 1} · {Math.round(c.set) % 360}°
                </span>
              </button>
            ))}
          </div>
          <small>箭头表示合成前的相位。每格下方为编号和移相器读数。0 dB 对应八路无损同相。</small>
          <label className="ctrl-label">
            第 {selected + 1} 个单元 · 指令 {Math.round(commands[selected])}°
            <input
              type="range"
              min="0"
              max="359"
              value={commands[selected]}
              disabled={!onRis}
              onChange={(e) => setCommands(commands.map((c, i) => (i === selected ? +e.target.value : c)))}
            />
          </label>
          <div className="last12-buttons">
            <button type="button" className="chip-btn" disabled={!onRis}
              onClick={() => setCommands(cs => cs.map((c,i) => i === selected ? (c + 180) % 360 : c))}>
              只将第 {selected + 1} 个单元反相
            </button>
            {([0, 1, 2] as const).map((b) => (
              <button
                type="button"
                key={b}
                className="chip-btn"
                disabled={!onRis}
                aria-pressed={bits === b}
                onClick={() => setBits(b)}
              >
                {b ? b + ' bit' : '连续'}
              </button>
            ))}
          </div>
          <small>
            {onRis ? '改变手机方向后再配相。若刚好落在可用档位，量化可以无损。' : '选择可调反射面后可逐个编辑。'}
          </small>
        </div>
      </div>
      <details>
        <summary>接回全章街道 · 单独增强的反射波加入原有多径会怎样？</summary>
        <div className="last12-split">
          <label className="ctrl-label">
            反射支路的公共相移 {common}°
            <input type="range" min="0" max="360" value={common} onChange={(e) => setCommon(+e.target.value)} />
          </label>
          <div>
            原 {street.rays.length} 路 {dbLabel(f.power)}　叠加后 <b>{dbLabel(total < 1e-24 ? 0 : total)}</b>
            {f.power > 0 && power > 0 ? (
              <div className="last12-buttons">
                <button type="button" className="chip-btn" onClick={() => setCommon(Math.round(parallel))}>
                  与原场同相
                </button>
                <button
                  type="button"
                  className="chip-btn"
                  onClick={() => setCommon(Math.round((parallel + 180) % 360))}
                >
                  与原场反相
                </button>
              </div>
            ) : (
              <small>
                {power === 0
                  ? '请先对准手机。反射支路现在为零。'
                  : '原场在零点，反射支路的公共相移不改变合成功率。'}
              </small>
            )}
          </div>
        </div>
        <p>
          读取全章探针这一点的复场。假设新支路在无损同相时场幅为原各径功率和平方根的一半。公共相移包含传播相位，改变它不会改变这条支路自身的功率，但会改变与原场的干涉。两次读数都以原各径功率和为基准。
        </p>
      </details>
      <small>
        半波间隔的单行远场模型，基站在 −30°，手机沿圆弧移动。普通墙面的场反射系数在此设为 0.5，金属和理想可调面取
        1。这里只比较相位，实际链路增益请到“级联路径”核算。
      </small>
    </div>
  );
}
