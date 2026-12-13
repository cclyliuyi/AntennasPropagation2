import { copyTextToClipboard, toCleanLatex } from '../../utils/dataExport.ts';
import { createPortal } from 'react-dom';
import { useMemo, useState, useRef, useLayoutEffect, type PointerEvent } from 'react';
import { ArrowUpRight, ArrowLeft, ArrowRight, X, Eye, EyeOff } from 'lucide-react';
import { inquiries, type Inquiry } from '../../data/inquiries.ts';
import { BOOK_CHAPTERS, type ActiveChapter } from '../../data/bookCatalog.ts';
import { Formula } from '../Formula.tsx';
import { fmt, readEntry, writeEntry } from '../lesson/record.ts';
import { relations } from './relations.ts';
import { Plate, highlights } from './Plates.tsx';
import { ApparatusScene, getLessonScene } from './ApparatusScene.tsx';

type Props = { q: Inquiry; x: number; setX: (x: number) => void };
const ink = ['var(--dv-ink-a, #0f6b67)', 'var(--dv-ink-b, #b85220)'];
const discrete = new Set(['4.6', '5.7', '5.10', '8.3']);
const tiny = (n: number) => (abs(n) < 1e-10 ? '0' : String(Number(n.toPrecision(3))));
const { abs } = Math;
function Graph({ q, x, setX, hidden }: Props & { hidden: boolean }) {
  const r = relations[q.id];
  const n = Math.round((q.max - q.min) / q.step);
  const ratio = (v: number) => (v - q.min) / (q.max - q.min);
  const project = (v: number) => 92 + 384 * ratio(v);
  const panelTitles = ['① 中间量：' + r.label, '② 目标量：' + q.output];
  const graphs = useMemo(
    () =>
      [r.mid, q.evaluate].map((fn, i) => {
        const ys = Array.from({ length: n + 1 }, (_, k) => fn(Number((q.min + k * q.step).toFixed(9))));
        const lo = Math.min(...ys),
          hi = Math.max(...ys),
          base = 104 + i * 112;
        const py = (y: number) => base - (68 * (y - lo)) / (hi - lo || 1);
        const path = ys.map((y, k) => [92 + (384 * k) / n, py(y)]);
        return { lo, hi, base, py, path, fn };
      }),
    [q, r, n],
  );
  function seek(e: PointerEvent<SVGSVGElement>) {
    const el = e.currentTarget;
    const pt = el.createSVGPoint();
    pt.x = e.clientX;
    pt.y = e.clientY;
    const p = pt.matrixTransform(el.getScreenCTM()!.inverse());
    const index = Math.round(n * Math.min(1, Math.max(0, (p.x - 92) / 384)));
    setX(Number((q.min + index * q.step).toFixed(9)));
  }
  return (
    <svg
      viewBox="0 0 500 264"
      className="dv-graph"
      role="img"
      aria-label={r.label + ' 与 ' + q.output + ' 随 ' + q.input + ' 的变化'}
      onPointerDown={(e) => {
        e.currentTarget.setPointerCapture(e.pointerId);
        seek(e);
      }}
      onPointerMove={(e) => {
        if (e.currentTarget.hasPointerCapture(e.pointerId)) seek(e);
      }}
    >
      {[0, 0.25, 0.5, 0.75, 1].map((k) => (
        <g key={k}>
          <path d={'M' + (92 + 384 * k) + ' 26v194'} stroke="var(--dv-grid, rgba(20,77,79,0.16))" strokeDasharray="3 4" />
          {(!discrete.has(q.id) || Number.isInteger(n * k)) &&
            (q.id !== '10.4' || Number.isInteger(2 * k)) && (
              <text x={92 + 384 * k} y="238" textAnchor={k === 1 ? 'end' : 'middle'} fill="var(--dv-axis, #465d5c)" fontSize="12.5">
                {Number((q.min + k * (q.max - q.min)).toFixed(4))}
              </text>
            )}
        </g>
      ))}
      <text x="284" y="257" textAnchor="middle" fill="var(--dv-axis, #465d5c)" fontSize="12.5">
        共用横轴：{q.input}
      </text>
      {graphs.map(({ lo, hi, base, py, path, fn }, i) => {
        const midTick = (hi + lo) / 2;
        return (
          <g key={i}>
            <text x="94" y={base - 78} textAnchor="start" fill={ink[i]} fontSize="13" fontWeight="600">
              {panelTitles[i]}
            </text>
            {i && hidden ? (
              <text x="284" y="182" fill={ink[i]} textAnchor="middle" fontSize="14">
                先预测结果，再揭晓下方曲线
              </text>
            ) : (
              <>
                <path d={'M92 ' + (base - 66) + 'v66h384'} fill="none" stroke="var(--dv-axis-line, rgba(20,77,79,0.42))" />
                <text x="82" y={base - 60} textAnchor="end" fill={ink[i]} fontSize="12.5">
                  {tiny(hi)}
                </text>
                {Math.abs(hi - lo) > 1e-9 && (
                  <text x="82" y={base - 29} textAnchor="end" fill="var(--dv-axis, #465d5c)" fontSize="12">
                    {tiny(midTick)}
                  </text>
                )}
                <text x="82" y={base + 4} textAnchor="end" fill={ink[i]} fontSize="12.5">
                  {tiny(lo)}
                </text>
                {lo < 0 && hi > 0 && (
                  <path d={'M92 ' + py(0) + 'h384'} stroke="var(--dv-axis-line, rgba(20,77,79,0.42))" strokeDasharray="5 5" />
                )}
                {discrete.has(q.id) ? (
                  path.map(([cx, cy], j) => <circle key={j} {...{ cx, cy }} r="3.5" fill={ink[i]} />)
                ) : (
                  <polyline points={path.join(' ')} stroke={ink[i]} strokeWidth="2.6" fill="none" />
                )}
                {[
                  { tag: 'A', vx: q.reference },
                  { tag: 'B', vx: q.trial },
                ].map((pt) => {
                  const px = project(pt.vx);
                  const pyv = py(fn(pt.vx));
                  return (
                    <g key={pt.tag}>
                      <circle
                        cx={px}
                        cy={pyv}
                        r="3.5"
                        fill="var(--dv-dot-bg, #f6f3eb)"
                        stroke={ink[i]}
                        strokeWidth="1.8"
                      />
                      {i === 1 && (
                        <text x={px} y={Math.max(base - 56, pyv - 8)} textAnchor="middle" fill={ink[i]} fontSize="12" fontWeight="600">
                          {pt.tag}
                        </text>
                      )}
                    </g>
                  );
                })}
                <path
                  d={'M' + project(x) + ' ' + (base - 66) + 'v66'}
                  stroke="var(--dv-cursor, #144d4f)"
                  strokeDasharray="5 4"
                />
                <circle
                  cx={project(x)}
                  cy={py(fn(x))}
                  r="6"
                  fill={ink[i]}
                  stroke="var(--dv-dot-bg, #f6f3eb)"
                  strokeWidth="2"
                />
              </>
            )}
          </g>
        );
      })}
    </svg>
  );
}
export function Proof({ q, x, setX }: Props) {
  const r = relations[q.id];
  const hasPlate = highlights.includes(q.id);
  const apparatus = getLessonScene(q.id);
  const [viewMode, setViewMode] = useState<'scene' | 'graph'>('scene');
  const [active, select] = useState(0);
  const [hidden, hide] = useState(false);
  const [copy, setCopy] = useState('复制公式');
  async function copyStep() {
    const ok = await copyTextToClipboard(toCleanLatex([r.start, r.bridge, q.tex][active]));
    setCopy(ok ? '已复制' : '复制失败');
    setTimeout(() => setCopy('复制公式'), 1800);
  }
  const [held, hold] = useState<number | null>(null);
  const mid = r.mid(x),
    result = r.finish(mid, x);
  const normX = (x - q.min) / (q.max - q.min || 1);
  const [inputName, inputUnit = ''] = q.input.split(' / ');
  const [midName, midUnit = ''] = r.label.split(' / ');
  const [outputName, outputUnit = ''] = q.output.split(' / ');
  const stepsMeta = [
    {
      num: '01',
      title: '建立物理出发点',
      role: '定义与几何/电路关系',
      tex: r.start,
      note: apparatus.sceneHint || ('从「' + r.label + '」的物理定义与几何/电路关系出发建立初始方程。'),
      bridgeHint: '引入中间量「' + midName + '」进行等价变形',
    },
    {
      num: '02',
      title: '关键变换与消元',
      role: '求出中间量：' + r.label,
      tex: r.bridge,
      note: q.argument,
      bridgeHint: '将中间量代入目标观测量，化简为最终工程关系',
    },
    {
      num: '03',
      title: '得到目标关系式',
      role: '最终输出：' + q.output,
      tex: q.tex,
      note: r.check,
      bridgeHint: '',
    },
  ];
  return (
    <div className="dv">
      <div className="dv-board" data-active={active}>
        <div className="dv-bar">
          <div>
            {[
              { id: 'scene' as const, label: hasPlate ? '物理装置与几何' : '物理装置示意' },
              { id: 'graph' as const, label: '联动变化曲线' },
            ].map((item) => (
              <button
                type="button"
                key={item.id}
                aria-pressed={(viewMode === item.id && !(item.id === 'scene' && hidden && hasPlate))}
                onClick={() => {
                  if (item.id === 'scene') hide(false);
                  setViewMode(item.id);
                }}
              >
                {item.label}
              </button>
            ))}
          </div>
          <button
            type="button"
            aria-pressed={hidden}
            onClick={() => {
              hide(!hidden);
              if (!hidden && active === 2) select(1);
            }}
          >
            {hidden ? <Eye size={16} /> : <EyeOff size={16} />}
            {hidden ? '揭晓结论' : '遮住结论'}
          </button>
        </div>
        <div className={viewMode === 'scene' && !(hidden && hasPlate) ? 'dv-plot dv-plot-dark' : 'dv-plot'}>
          {viewMode === 'scene' && !(hidden && hasPlate) ? (
            hasPlate ? (
              <Plate q={q} x={x} step={active} />
            ) : (
              <ApparatusScene
                lessonId={q.id}
                x={x}
                normX={normX}
                result={result}
                inputLabel={q.input}
                inputVal={fmt(x) + (inputUnit ? ' ' + inputUnit : '')}
                midLabel={r.label}
                midVal={fmt(mid) + (midUnit ? ' ' + midUnit : '')}
                outputLabel={q.output}
                outputVal={fmt(result) + (outputUnit ? ' ' + outputUnit : '')}
                hideOutput={hidden}
              />
            )
          ) : (
            <Graph q={q} x={x} setX={setX} hidden={hidden} />
          )}
        </div>
        <div className="dv-read">
          {[r.label, q.output].map((s, i) => (
            <div key={s}>
              <span>{i ? '最终结论 · ' : '中间量 · '}{s}</span>
              <b>{i && hidden ? '?' : fmt(i ? result : mid)}</b>
            </div>
          ))}
        </div>
        <label htmlFor={'dv-' + q.id}>
          调节自变量：{q.input}
          <b>{fmt(x)}</b>
        </label>
        <input
          type="range"
          id={'dv-' + q.id}
          min={q.min}
          max={q.max}
          step={q.step}
          value={x}
          onChange={(e) => setX(e.target.valueAsNumber)}
        />
        <div className="dv-bar">
          <div>
            {[q.reference, q.trial].map((v, i) => (
              <button key={v} type="button" aria-pressed={x === v} onClick={() => setX(v)}>
                {i ? '工况 B' : '工况 A'}　{fmt(v)}
              </button>
            ))}
          </div>
          <button
            type="button"
            aria-pressed={held !== null}
            onClick={() => hold(held === null ? x : null)}
          >
            {held === null ? '固定对照点' : '取消对照'}
          </button>
        </div>
        {held !== null && (
          <div className="dv-diff">
            对照点 {fmt(held)}　·　中间量变化 {fmt(mid - r.mid(held))}
            {!hidden && '　·　结论变化 ' + fmt(result - q.evaluate(held))}
          </div>
        )}
      </div>
      <div className="dv-paper">
        <div className="dv-premise">
          <span className="dv-premise-kicker">推演对象 · {apparatus.device}</span>
          <div className="dv-chain">
            <span>{inputName}</span>
            <i>→</i>
            <span>{midName}</span>
            <i>→</i>
            <strong>{outputName}</strong>
          </div>
        </div>
        {stepsMeta.map((st, i) => (
          <div className="dv-step" key={st.num} data-current={i === active}>
            <button
              type="button"
              className="dv-equation"
              aria-pressed={i === active}
              onClick={() => {
                if (i === 2) hide(false);
                select(i);
              }}
            >
              <span className="dv-title">
                <b>{st.num}</b>
                {st.title}
                <em className="dv-role">{st.role}</em>
                <span>{i === active ? '●' : '○'}</span>
              </span>
              {i === 2 && hidden ? (
                <span className="dv-mask">点击揭晓最终推导公式</span>
              ) : (
                <Formula display tex={st.tex} copyable={false} annotateSymbols={false} />
              )}
            </button>
            <p className="dv-note">{st.note}</p>
            {st.bridgeHint && <div className="dv-bridge-hint">↓ {st.bridgeHint}</div>}
          </div>
        ))}
        <div className="dv-subst" aria-label="代入当前工况验算">
          <div className="dv-subst-head">
            <b>04</b>
            <span>代入当前工况实时验算</span>
          </div>
          <div className="dv-subst-row">
            <span>
              {inputName} = <b>{fmt(x)}</b> {inputUnit}
            </span>
            <i>⇒</i>
            <span>
              {midName} = <b>{fmt(mid)}</b> {midUnit}
            </span>
            <i>⇒</i>
            <span>
              {outputName} = <strong>{hidden ? '?' : fmt(result)}</strong> {outputUnit}
            </span>
          </div>
        </div>
        <div className="dv-foot">
          <span>当前聚焦：第 {active + 1} / 3 步</span>
          <button className="dv-copy" type="button" aria-label="复制当前步骤的 LaTeX" onClick={copyStep}>
            {copy}
          </button>
          <button
            type="button"
            onClick={() => {
              if (active === 1) hide(false);
              select((active + 1) % 3);
            }}
          >
            {active === 2 ? '回看物理出发点' : active === 1 ? '查看最终关系' : '聚焦下一步'}
            <ArrowRight size={16} />
          </button>
        </div>
      </div>
    </div>
  );
}
function GalleryEntry({ q }: { q: Inquiry }) {
  const [x, setX] = useState(() => readEntry(q.id).position ?? q.trial);
  return (
    <Proof
      q={q}
      x={x}
      setX={(value) => {
        setX(value);
        writeEntry(q.id, { ...readEntry(q.id), position: value });
      }}
    />
  );
}
export function ProofIndex({ enter }: { enter: (ch: ActiveChapter, id: string) => void }) {
  const [open, setOpen] = useState(false);
  const [id, choose] = useState('5.3');
  const ref = useRef<HTMLDialogElement>(null);
  useLayoutEffect(() => {
    if (ref.current) ref.current.scrollTop = 0;
  }, [id]);
  const q = inquiries.get(id)!;
  const ch = Number(id.split('.')[0]) as ActiveChapter;
  const list = BOOK_CHAPTERS[ch - 1].sections.filter((s) => inquiries.has(s.num));
  const index = list.findIndex((s) => s.num === id);
  useLayoutEffect(() => {
    if (open) ref.current?.showModal();
  }, [open]);
  return (
    <span className="dv-index">
      <button type="button" aria-haspopup="dialog" onClick={() => setOpen(true)}>
        <b>{inquiries.size}</b> 组公式推演 <ArrowUpRight size={14} />
      </button>
      {open &&
        createPortal(
          <dialog
            data-no-math="true"
            aria-label="全书公式推演"
            ref={ref}
            onClose={() => setOpen(false)}
            onKeyDown={(e) => e.stopPropagation()}
            className="dv-dialog"
          >
            <div className="dv-tools">
              <strong>公式推演</strong>
              <select
                aria-label="推演章节"
                value={ch}
                onChange={(e) => choose(highlights[+e.target.value - 1])}
              >
                {BOOK_CHAPTERS.map((c) => (
                  <option key={c.id} value={c.id}>
                    第 {c.id} 章　{c.shortTitle}
                  </option>
                ))}
              </select>
              <select aria-label="推演小节" value={id} onChange={(e) => choose(e.target.value)}>
                {list.map((s) => (
                  <option key={s.num} value={s.num}>
                    {s.num}　{inquiries.get(s.num)!.output}
                    {highlights.includes(s.num) ? '　◉' : ''}
                  </option>
                ))}
              </select>
              <button type="button" aria-label="关闭公式推演" onClick={() => ref.current?.close()}>
                <X />
              </button>
            </div>
            <div className="inquiry">
              <h2>{q.question}</h2>
              <GalleryEntry key={id} q={q} />
              <div className="dv-turn">
                <button type="button" disabled={!index} onClick={() => choose(list[index - 1].num)}>
                  <ArrowLeft size={16} />
                  上一节
                </button>
                <button
                  type="button"
                  onClick={() => {
                    ref.current?.close();
                    enter(ch, id);
                  }}
                >
                  进入正文 § {id}
                  <ArrowUpRight size={16} />
                </button>
                <button
                  type="button"
                  disabled={index === list.length - 1}
                  onClick={() => choose(list[index + 1].num)}
                >
                  下一节
                  <ArrowRight size={16} />
                </button>
              </div>
            </div>
          </dialog>,
          document.body,
        )}
    </span>
  );
}
