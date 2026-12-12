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

type Props = { q: Inquiry; x: number; setX: (x: number) => void };
const ink = ['#87ecdc', '#ffbe7e'];
const discrete = new Set(['4.6', '5.7', '5.10', '8.3']);
const tiny = (n: number) => (abs(n) < 1e-10 ? '0' : String(Number(n.toPrecision(3))));
const { abs } = Math;
function Graph({ q, x, setX, hidden }: Props & { hidden: boolean }) {
  const r = relations[q.id];
  const n = Math.round((q.max - q.min) / q.step);
  const ratio = (v: number) => (v - q.min) / (q.max - q.min);
  const project = (v: number) => 92 + 384 * ratio(v);
  const graphs = useMemo(
    () =>
      [r.mid, q.evaluate].map((fn, i) => {
        const ys = Array.from({ length: n + 1 }, (_, k) => fn(Number((q.min + k * q.step).toFixed(9))));
        const lo = Math.min(...ys),
          hi = Math.max(...ys),
          base = 94 + i * 112;
        const py = (y: number) => base - (76 * (y - lo)) / (hi - lo || 1);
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
      viewBox="0 0 500 244"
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
          <path d={'M' + (92 + 384 * k) + ' 14v196'} stroke="#89c4bf4d" strokeDasharray="3 4" />
          {(!discrete.has(q.id) || Number.isInteger(n * k)) &&
            (q.id !== '10.4' || Number.isInteger(2 * k)) && (
              <text x={92 + 384 * k} y="235" textAnchor={k === 1 ? 'end' : 'middle'} fill="#c4dad5">
                {Number((q.min + k * (q.max - q.min)).toFixed(4))}
              </text>
            )}
        </g>
      ))}
      {graphs.map(({ lo, hi, base, py, path, fn }, i) =>
        i && hidden ? (
          <text key={i} x="275" y="178" fill={ink[i]} textAnchor="middle">
            先预测结果，再揭晓曲线
          </text>
        ) : (
          <g key={i}>
            <path d={'M92 ' + (base - 76) + 'v76h384'} fill="none" stroke="#8dcfc878" />
            <text x="80" y={base - 70} textAnchor="end" fill={ink[i]}>
              {tiny(hi)}
            </text>
            <text x="80" y={base + 5} textAnchor="end" fill={ink[i]}>
              {tiny(lo)}
            </text>
            {lo < 0 && hi > 0 && (
              <path d={'M92 ' + py(0) + 'h384'} stroke="#daeee681" strokeDasharray="5 5" />
            )}
            {discrete.has(q.id) ? (
              path.map(([cx, cy], j) => <circle key={j} {...{ cx, cy }} r="3.5" fill={ink[i]} />)
            ) : (
              <polyline points={path.join(' ')} stroke={ink[i]} strokeWidth="2.6" fill="none" />
            )}
            <path
              d={'M' + project(x) + ' ' + (base - 76) + 'v76'}
              stroke="white"
              strokeDasharray="5 4"
            />
            <circle
              cx={project(x)}
              cy={py(fn(x))}
              r="6"
              fill={ink[i]}
              stroke="#0a2c31"
              strokeWidth="2"
            />
          </g>
        ),
      )}
    </svg>
  );
}
export function Proof({ q, x, setX }: Props) {
  const r = relations[q.id];
  const has = highlights.includes(q.id);
  const [diagram, setDiagram] = useState(has);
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
  const titles = ['物理条件', '关键变换', '得到关系'];
  const notes = [q.intuition, q.argument, r.check];
  return (
    <div className="dv">
      <div className="dv-board" data-active={active}>
        <div className="dv-bar">
          {has ? (
            <div>
              {['物理图解', '联动曲线'].map((s, i) => (
                <button
                  type="button"
                  key={i}
                  aria-pressed={(diagram && !hidden) === (i === 0)}
                  onClick={() => {
                    if (!i) hide(false);
                    setDiagram(i === 0);
                  }}
                >
                  {s}
                </button>
              ))}
            </div>
          ) : (
            <span>联动曲线　·　共用横轴</span>
          )}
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
        <div className="dv-plot">
          {diagram && !hidden ? (
            <Plate q={q} x={x} step={active} />
          ) : (
            <Graph q={q} x={x} setX={setX} hidden={hidden} />
          )}
        </div>
        <div className="dv-read">
          {[r.label, q.output].map((s, i) => (
            <div key={s}>
              <span>{s}</span>
              <b>{i && hidden ? '?' : fmt(i ? result : mid)}</b>
            </div>
          ))}
        </div>
        <label htmlFor={'dv-' + q.id}>
          {q.input}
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
                {i ? 'B' : 'A'}　{fmt(v)}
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
            对照 {fmt(held)}　中间量变化 {fmt(mid - r.mid(held))}
            {!hidden && '　结果变化 ' + fmt(result - q.evaluate(held))}
          </div>
        )}
      </div>
      <div className="dv-paper">
        {[r.start, r.bridge, q.tex].map((tex, i) => (
          <div className="dv-step" key={i} data-current={i === active}>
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
                <b>0{i + 1}</b>
                {titles[i]}
                <span>{i === active ? '●' : '○'}</span>
              </span>
              {i === 2 && hidden ? (
                <span className="dv-mask">点击检验你的推导</span>
              ) : (
                <Formula display tex={tex} copyable={false} annotateSymbols={false} />
              )}
            </button>
            {i === active && <p>{notes[i]}</p>}
          </div>
        ))}
        <div className="dv-foot">
          <span>{active + 1} / 3</span>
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
            {active === 2 ? '回看条件' : active === 1 ? '查看结论' : '看下一步'}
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
