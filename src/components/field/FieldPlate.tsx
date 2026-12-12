import { useEffect, useRef, useState, useMemo, type PointerEvent } from 'react';
import { ArrowUpRight, Download, Pause, Play, RotateCcw, StepForward } from 'lucide-react';
import { inquiries } from '../../data/inquiries.ts';
import { usePublication } from '../../publication/PublicationContext.tsx';
import type { ActiveChapter } from '../../data/bookCatalog.ts';
import { renderer, W, H } from './paint.ts';
import { plates, insight, type Plate } from './stories.ts';

const stopValue = (v: number, min: number, max: number, step: number) =>
  Math.min(max, Math.max(min, Number((Math.round((v - min) / step) * step + min).toFixed(6))));

function isAverage(id: string, mode: number) {
  return (id === '1.3' || id === '9.5') && mode === 1;
}

function downloadFigure(canvas: HTMLCanvasElement, p: Plate, x: number, mode: number, phase: number) {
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
      (isAverage(p.id, mode) ? '　·　周期平均' : '　·　演示进度 ' + (phase * 100).toFixed(1) + '%'),
    26,
    H + 90,
  );
  g.font = '16px sans-serif';
  g.fillText(
    p
      .read(x, mode)
      .map(([k, v]) => k + ' ' + v)
      .join('　 /　'),
    26,
    H + 120,
  );
  g.font = '14px sans-serif';
  g.fillStyle = '#506666';
  let s = '',
    line = H + 152;
  for (const char of p.caption) {
    if (g.measureText(s + char).width > W - 52) {
      g.fillText(s, 26, line);
      line += 21;
      s = '';
    }
    s += char;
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

export function FieldPlate({
  plate: p,
  x,
  mode,
  onChange,
  book = false,
}: {
  plate: Plate;
  x: number;
  mode: number;
  onChange: (v: number, mode: number) => void;
  book?: boolean;
}) {
  const { onSelectChapter } = usePublication();
  const q = inquiries.get(p.id)!;
  const canvas = useRef<HTMLCanvasElement>(null);
  const scrub = useRef<HTMLInputElement>(null);
  const phase = useRef(0.16);
  const paint = useMemo(() => renderer(p.id), [p.id]);
  const [playing, play] = useState(() => !window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  const [visible, show] = useState(false);

  const picked = p.steps.findIndex((s) => s.x === x && s.mode === mode);
  const shot = p.steps[picked];
  const frozen = isAverage(p.id, mode);
  const running = playing && visible && !frozen;
  const metrics = p.read(x, mode);
  const describe = metrics.map(([k, v]) => k + ' ' + v).join('，');
  function draw(t: number) {
    const el = canvas.current,
      ctx = el?.getContext('2d');
    if (!ctx) return;
    phase.current = t;
    paint(ctx, x, mode, t);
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
  }, [running, x, mode, paint]);
  function go(i: number) {
    const s = p.steps[i];
    onChange(s.x, s.mode);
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
              图 {p.num}　 /　{p.topic}
            </span>
            <span>{hint}</span>
            <button
              type="button"
              onClick={() => {
                play(false);
                downloadFigure(canvas.current!, p, x, mode, phase.current);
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
            aria-label={p.title + '。' + p.symbol + ' ' + x + p.unit + '。' + describe}
            onPointerDown={(e) => {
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
                go(0);
              }}
            >
              <RotateCcw size={16} />
            </button>
          </div>
        </div>
        <div className="field-story">
          <div className="field-kicker">
            § {p.id} <i />
            {p.topic}观测
          </div>
          <h3>{p.title}</h3>
          <div className="field-stops" role="group" aria-label="分步观测">
            {p.steps.map((s, i) => (
              <button type="button" key={s.label} aria-pressed={picked === i} onClick={() => go(i)}>
                <span>0{i + 1}</span>
                {s.label}
              </button>
            ))}
          </div>
          <p>{shot?.text ?? insight(p.id, x, mode)}</p>
          <div className="field-question">
            <span>追问</span>
            {p.prompt}
          </div>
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
          <dl>
            {metrics.map(([k, v]) => (
              <div key={k}>
                <dt>{k}</dt>
                <dd>{v}</dd>
              </div>
            ))}
          </dl>
        </div>
      </div>
      <div className="field-footer">
        <p>{p.caption}</p>
        {book && (
          <button
            type="button"
            onClick={() => onSelectChapter(Number(p.id.split('.')[0]) as ActiveChapter, p.id)}
          >
            进入教材 § {p.id} <ArrowUpRight size={16} />
          </button>
        )}
      </div>
    </section>
  );
}

export function FieldAtlas() {
  const [index, setIndex] = useState(0);
  const p = plates[index];
  const [settings, change] = useState(() =>
    plates.map((p) => ({ x: p.steps[0].x, mode: p.steps[0].mode })),
  );
  return (
    <section id="field-atlas" data-no-math="true" aria-label="电磁图志">
      <div className="field-title">
        <h2>
          电磁图志 <em lang="en">Field Studies</em>
        </h2>
        <div className="field-index" role="group" aria-label="选择图版">
          {plates.map((p, i) => (
            <button type="button" key={p.id} onClick={() => setIndex(i)} aria-pressed={index === i}>
              <span>{p.num}</span>
              {p.topic}
            </button>
          ))}
        </div>
      </div>
      <FieldPlate
        key={p.id}
        plate={p}
        {...settings[index]}
        onChange={(x, mode) => change((list) => list.map((s, i) => (i === index ? { x, mode } : s)))}
        book
      />
    </section>
  );
}
