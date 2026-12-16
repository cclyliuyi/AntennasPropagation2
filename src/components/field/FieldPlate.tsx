import { useEffect, useRef, useState, useMemo, type PointerEvent } from 'react';
import { ArrowRight, ArrowUpRight, Download, EyeOff, Maximize2, Pause, Play, RotateCcw, StepForward, X } from 'lucide-react';
import { inquiries } from '../../data/inquiries.ts';
import { usePublication } from '../../publication/PublicationContext.tsx';
import type { ActiveChapter } from '../../data/bookCatalog.ts';
import { renderer, W, H } from './paint.ts';
import { insight as lessonInsight, type Plate as LessonPlate } from './stories.ts';
import { plates, insight, type AtlasPlate, type PlateSetting } from './atlasStories.ts';
import { AtlasCover } from './AtlasCover.tsx';
import { AtlasClosing } from './AtlasClosing.tsx';

type Plate = LessonPlate | AtlasPlate;

const stopValue = (v: number, min: number, max: number, step: number) =>
  Math.min(max, Math.max(min, Number((Math.round((v - min) / step) * step + min).toFixed(6))));

function isAverage(id: string, mode: number) {
  return (id === '1.3' || id === '9.5') && mode === 1;
}

function downloadFigure(canvas: HTMLCanvasElement, p: Plate, x: number, mode: number, phase: number, overlay: boolean) {
  const file = document.createElement('canvas');
  file.width = W * 2;
  file.height = (H + 202) * 2;
  const g = file.getContext('2d')!;
  g.scale(2, 2);
  g.fillStyle = '#faf8f1';
  g.fillRect(0, 0, W, H + 202);
  g.fillStyle = '#103f40';
  g.font = '600 23px serif';
  g.fillText(p.id + '　' + p.title, 26, 39);
  g.font = '15px sans-serif';
  g.textAlign = 'right';
  g.fillText('天线与电波传播　 /　电磁图志 ' + p.num, W - 25, 38);
  g.textAlign = 'left';
  g.drawImage(canvas, 0, 60, W, H);
  g.font = '600 17px sans-serif';
  g.fillText(
    p.symbol +
      ' = ' +
      x +
      p.unit +
      '　·　' +
      p.modeLabel +
      ' ' +
      p.modes[mode] +
      (isAverage(p.id, mode) ? '　·　周期平均' : '　·　演示进度 ' + (phase * 100).toFixed(1) + '%') +
      (overlay && 'reference' in p ? '　·　紫色虚线 ' + p.reference : ''),
    26,
    H + 90,
    W - 52,
  );
  g.font = '16px sans-serif';
  g.fillText(
    p
      .read(x, mode)
      .map(([k, v]) => k + ' ' + v)
      .join('　 /　'),
    26,
    H + 120,
    W - 52,
  );
  g.font = '14px sans-serif';
  g.fillStyle = '#506666';
  let s = '',
    line = H + 152;
  const width = g.measureText(p.caption).width;
  const wrap = width <= W - 52 ? W - 52 : Math.min(W - 52, width / 2 + 28);
  // Keep units with their numbers, and punctuation with the preceding glyph.
  for (const word of p.caption.match(/(?:[\d.]+(?: (?:MHz|km|dB))?|.)[，、。]?/gu) ?? []) {
    if (g.measureText(s + word).width > wrap) {
      g.fillText(s, 26, line);
      line += 21;
      s = '';
    }
    s += word;
  }
  g.fillText(s, 26, line);
  file.toBlob((b) => {
    if (!b) return;
    const a = document.createElement('a');
    a.href = URL.createObjectURL(b);
    a.download = '电磁图志-' + p.id + '-' + x + '-' + mode + '.png';
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 3000);
  });
}

function Readings({ plate, values, compare }: {
  plate: AtlasPlate;
  values: [string, string][];
  compare: boolean;
}) {
  const base = plate.steps[0];
  return (
    <table className="atlas-values" aria-label="当前条件与原图条件的模型读数">
      <thead>
        <tr>
          <th scope="col">读数</th>
          {values.map(([name]) => <th scope="col" key={name}>{name}</th>)}
        </tr>
      </thead>
      <tbody>
        <tr>
          <th scope="row">当前</th>
          {values.map(([name, value]) => <td key={name}>{value}</td>)}
        </tr>
        {compare && (
          <tr>
            <th scope="row" title={plate.reference}>原图</th>
            {plate.read(base.x, base.mode).map(([name, value]) => <td key={name}>{value}</td>)}
          </tr>
        )}
      </tbody>
    </table>
  );
}

export function FieldPlate({
  plate: p,
  x,
  mode,
  onChange,
}: {
  plate: Plate;
  x: number;
  mode: number;
  onChange: (v: number, mode: number) => void;
}) {
  const book = 'guide' in p;
  const q = inquiries.get(p.id)!;
  const canvas = useRef<HTMLCanvasElement>(null);
  const loupe = useRef<HTMLDialogElement>(null);
  const enlarged = useRef<HTMLCanvasElement>(null);
  const scrub = useRef<HTMLInputElement>(null);
  const phase = useRef(0.16);
  const paint = useMemo(() => renderer(p.id, book), [p.id, book]);
  const [playing, play] = useState(() => !window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  const [visible, show] = useState(false);
  const [overlay, setOverlay] = useState(true);
  const [magnifying, setMagnifying] = useState(false);

  // In the first, second and fourth plates the mode only changes the quantity displayed.
  const physicalMode = p.id === '5.6' || p.id === '11.3';
  const picked = p.steps.findIndex((s) => s.x === x && ((book && !physicalMode) || s.mode === mode));
  const shot = p.steps[picked];
  const comparing = book && picked !== 0;
  const initial = p.steps[0];
  const reference = comparing && overlay ? p.steps[0] : undefined;
  const frozen = isAverage(p.id, mode);
  const running = playing && visible && !frozen && !magnifying;
  const metrics = p.read(x, mode);
  const describe = metrics.map(([k, v]) => k + ' ' + v).join('，');
  function draw(t: number) {
    const el = canvas.current,
      ctx = el?.getContext('2d');
    if (!ctx) return;
    phase.current = t;
    paint(ctx, x, mode, t, reference);
    if (scrub.current) scrub.current.value = String(t);
  }
  useEffect(() => {
    const el = canvas.current!,
      doc = el.ownerDocument;
    let inside = false;
    const update = () => show(inside && !doc.hidden && !document.hidden);
    const obs = new IntersectionObserver((es) => {
      inside = es[0].isIntersecting;
      update();
    });
    obs.observe(el);
    doc.addEventListener('visibilitychange', update);
    document.addEventListener('visibilitychange', update);
    return () => {
      obs.disconnect();
      doc.removeEventListener('visibilitychange', update);
      document.removeEventListener('visibilitychange', update);
    };
  }, []);
  useEffect(() => {
    draw(phase.current);
    if (!running) return;
    let frame = 0,
      prev = performance.now();
    const tick = (now: number) => {
      if (now - prev >= 32) {
        draw((phase.current + Math.min(now - prev, 100) / (p.id === '11.3' ? 8300 : 5100)) % 1);
        prev = now;
      }
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [running, x, mode, paint, reference]);
  function go(i: number) {
    const s = p.steps[i];
    onChange(s.x, book && !physicalMode ? mode : s.mode);
  }
  function magnify() {
    const copy = enlarged.current;
    if (!copy || !canvas.current || !loupe.current) return;
    copy.getContext('2d')?.drawImage(canvas.current, 0, 0);
    setMagnifying(true);
    loupe.current.showModal();
    const viewport = copy.parentElement!;
    viewport.scrollLeft = (viewport.scrollWidth - viewport.clientWidth) / 2;
  }
  function drag(e: PointerEvent<HTMLCanvasElement>) {
    const r = e.currentTarget.getBoundingClientRect();
    const a = ((e.clientX - r.left) * W) / r.width,
      b = ((e.clientY - r.top) * H) / r.height;
    let v = x;
    if (p.id === '1.3') v = (Math.atan2(Math.abs(a - 390), 230 - b) * 180) / Math.PI;
    if (p.id === '3.3') {
      if (b > 300) return;
      const theta = (Math.atan2(161 - b, a - (a < 390 ? 202 : 578)) * 180) / Math.PI;
      v = theta < 0 ? theta + 180 : theta;
    }
    if (p.id === '5.6') v = (Math.atan2(Math.max(a - 390, 0), 333 - b) * 180) / Math.PI;
    if (p.id === '9.5') v = (238 - b) / 52;
    if (p.id === '11.3') v = 70 * Math.max(0, (a - 84) / 634);
    onChange(stopValue(v, q.min, q.max, q.step), mode);
  }

  const hint = {
    '1.3': '沿圆周拖动观察点',
    '3.3': '在椭圆上拖动探针',
    '5.6': '在右半区拖动主峰',
    '9.5': '上下拖动刃顶',
    '11.3': '横向拖动改变入射角',
  }[p.id];
  return (
    <section className="field-plate" data-plate={p.id} aria-label={p.title} data-no-math="true">
      <div className="field-grid">
        <div className="field-stage">
          <div className="field-top">
            <span>
              <span className="field-number">图 {p.num}　 /　</span>{p.topic}
            </span>
            <span className="field-hint">{hint}</span>
            {book && comparing && (
              <button type="button" className="atlas-overlay" aria-pressed={overlay}
                aria-label={'叠加原图 ' + p.reference}
                title={overlay ? '隐藏原图的紫色虚线' : '叠加原图的紫色虚线'}
                onClick={() => setOverlay(!overlay)}>
                {overlay ? <i aria-hidden="true" /> : <EyeOff size={15} />}原图 {p.reference}
              </button>
            )}
            {book && (
              <button type="button" aria-label="定格放大" title="定格放大" aria-haspopup="dialog"
                onClick={magnify}><Maximize2 size={16} /></button>
            )}
            <button
              type="button"
              onClick={() => {
                play(false);
                downloadFigure(canvas.current!, p, x, mode, phase.current, !!reference);
              }}
              aria-label="定格并下载带读数的 PNG 图"
              title="定格并下载带读数的 PNG 图"
            >
              <Download size={16} />
              存图
            </button>
          </div>
          <canvas
            width={W * 2}
            height={H * 2}
            ref={canvas}
            role="img"
            aria-label={p.title + '。' + p.modes[mode] + '。' + p.symbol + ' ' + x + p.unit + '。' + describe}
            onPointerDown={(e) => {
              if (!e.isPrimary || e.button !== 0) return;
              e.currentTarget.setPointerCapture(e.pointerId);
              drag(e);
            }}
            onPointerMove={(e) => {
              if (e.currentTarget.hasPointerCapture(e.pointerId)) drag(e);
            }}
          />
          <div className="field-transport">
            {frozen ? (
              <span>周期平均量不随演示时间变化。</span>
            ) : (
              <>
                <button
                  type="button"
                  title={playing ? '暂停' : '播放'}
                  aria-label={playing ? '暂停' : '播放'}
                  onClick={() => play((v) => !v)}
                >
                  {playing ? <Pause size={17} /> : <Play size={17} />}
                </button>
                <input
                  ref={scrub}
                  aria-label="演示时间进度"
                  type="range"
                  min={0}
                  max={1}
                  step={0.001}
                  defaultValue={phase.current}
                  onChange={(e) => {
                    play(false);
                    draw(e.target.valueAsNumber);
                  }}
                />
                <button
                  type="button"
                  aria-label="前进一帧"
                  title="前进一帧"
                  onClick={() => {
                    play(false);
                    draw((phase.current + 0.01) % 1);
                  }}
                >
                  <StepForward size={18} />
                </button>
              </>
            )}
            <button
              type="button"
              title="复位"
              aria-label="复位图版"
              onClick={() => {
                phase.current = 0.16;
                draw(0.16);
                setOverlay(true);
                onChange(initial.x, initial.mode);
              }}
            >
              <RotateCcw size={16} />
            </button>
          </div>
        </div>
        <div className="field-story">
          <div className="field-kicker">
            § {p.id} <i />
            {book ? p.picture : p.topic + '观测'}
          </div>
          <h3>{p.title}</h3>
          {book && <p className="atlas-guide">{p.guide(mode)}</p>}
          <div className="field-stops" role="group" aria-label="分步观测">
            {p.steps.map((s, i) => (
              <button type="button" key={s.label} aria-pressed={picked === i} onClick={() => go(i)}>
                {!book && <span>0{i + 1}</span>}
                {s.label}
              </button>
            ))}
          </div>
          <p className="field-observation" aria-live="polite">
            {book && <b>{['先猜一猜', '对照', '再试一步'][picked] ?? '自由观察'}</b>}
            {shot?.text ?? (book ? insight : lessonInsight)(p.id, x, mode)}
          </p>
          {!book && <div className="field-question">
            <span>追问</span>{p.prompt}
          </div>}
          <div className="field-adjust">
            <div className="field-label">
              <span>{p.symbol}</span>
              <output>
                {x}
                {p.unit}
              </output>
            </div>
            <input
              type="range"
              aria-label={p.symbol}
              min={q.min}
              max={q.max}
              step={q.step}
              value={x}
              onChange={(e) => onChange(e.target.valueAsNumber, mode)}
            />
            <div role="group" aria-label={p.modeLabel} className="field-modes">
              {p.modes.map((s, i) => (
                <button type="button" key={s} aria-pressed={mode === i} onClick={() => onChange(x, i)}>
                  {s}
                </button>
              ))}
            </div>
          </div>
          {book ? <Readings plate={p} values={metrics} compare={comparing} /> : <dl>
            {metrics.map(([k, v]) => (
              <div key={k}>
                <dt>{k}</dt>
                <dd>{v}</dd>
              </div>
            ))}
          </dl>}
        </div>
      </div>
      {!book && <div className="field-footer"><p>{p.caption}</p></div>}
      {book && (
        <dialog className="atlas-loupe" ref={loupe} aria-label={'定格放大 · ' + p.picture}
          onClose={() => setMagnifying(false)}>
          <header>
            <strong>图 {p.num}　{p.picture}</strong>
            <button type="button" aria-label="关闭放大图" onClick={() => loupe.current?.close()}>
              <X size={20} />
            </button>
          </header>
          <div tabIndex={0} role="region" aria-label="放大图，小屏可横向滚动">
            <canvas ref={enlarged} width={W * 2} height={H * 2} role="img" aria-label={p.guide(mode)} />
          </div>
          <footer>
            <span>{p.symbol} {x}{p.unit}　·　{p.modes[mode]}{reference && '　·　紫色虚线 ' + p.reference}</span>
            <strong>{describe}</strong>
          </footer>
        </dialog>
      )}
    </section>
  );
}

// Return to the inspected diagram after a chapter visit. Deliberately separate
// from lesson records, and discarded on page reload.
let atlasIndex = 0;
let atlasSettings: PlateSetting[] = plates.map(p => ({ x: p.steps[0].x, mode: p.steps[0].mode }));

export function FieldAtlas() {
  const { onSelectChapter, onNavigateBookSection } = usePublication();
  const [index, setIndex] = useState(atlasIndex);
  const [settings, change] = useState(atlasSettings);
  const p = plates[index];
  const next = plates[index + 1];
  const section = useRef<HTMLElement>(null);
  function select(i: number, advanceFocus = false) {
    atlasIndex = i;
    setIndex(i);
    requestAnimationFrame(() => {
      const btn = section.current?.querySelector<HTMLButtonElement>('.field-index [aria-pressed="true"]');
      if (advanceFocus) btn?.focus({ preventScroll: true });
      if (advanceFocus || window.innerWidth <= 800)
        btn?.parentElement?.scrollIntoView({ block: 'start', behavior: 'instant' });
    });
  }
  function advance() {
    if (!next) {
      const closing = section.current?.querySelector<HTMLElement>('.atlas-closing');
      closing?.focus({ preventScroll: true });
      closing?.scrollIntoView({ block: 'start', behavior: 'instant' });
      return;
    }
    select(index + 1, true);
  }
  return (
    <section id="field-atlas" ref={section} data-no-math="true" aria-labelledby="atlas-title">
      <AtlasCover index={index} onSelect={select} />
      <FieldPlate
        key={p.id}
        plate={p}
        {...settings[index]}
        onChange={(x, mode) => {
          atlasSettings = settings.map((s, i) => i === index ? { x, mode } : s);
          change(atlasSettings);
        }}
      />
      <footer className="atlas-notes">
        <details key={p.id}>
          <summary><span>再想一想</span>{p.prompt}</summary>
          <p>{p.answer}</p>
        </details>
        <p className="atlas-assumptions"><span>图注</span>{p.caption}</p>
        <div className="atlas-links">
          <button type="button"
            onClick={() => onSelectChapter(Number(p.id.split('.')[0]) as ActiveChapter, p.id)}>
            进入教材 § {p.id} <ArrowUpRight size={16} />
          </button>
          <button type="button" onClick={advance}>
            {next ? '下一图 · ' + next.topic : '换一张图试试'} <ArrowRight size={16} />
          </button>
        </div>
      </footer>
      {!next && <AtlasClosing onRead={() => onNavigateBookSection('preface')} />}
    </section>
  );
}
