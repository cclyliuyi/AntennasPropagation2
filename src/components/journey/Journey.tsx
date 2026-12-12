import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  ArrowLeft,
  ArrowRight,
  AudioLines,
  BookOpen,
  Info,
  Pause,
  Play,
  RotateCcw,
  X,
} from 'lucide-react';
import { BOOK_CHAPTERS, type ActiveChapter } from '../../data/bookCatalog.ts';
import { usePublication } from '../../publication/PublicationContext.tsx';
import { journeys } from './chapters.ts';
import { readings } from './physics.ts';
import { draw } from './paint.ts';

const bookmark = 'em-journey-v1';
const pad = (n: number) => String(n).padStart(2, '0');
function start(chapter?: ActiveChapter) {
  try {
    const { ch, index } = JSON.parse(localStorage.getItem(bookmark) ?? '{}');
    if (
      (!chapter || chapter === ch) &&
      Number.isInteger(ch) &&
      Number.isInteger(index) &&
      journeys[ch as ActiveChapter]?.scenes[index]
    )
      return { ch: ch as ActiveChapter, index: index as number };
  } catch {
    /* Offline readers may block local storage. */
  }
  return { ch: chapter ?? 1, index: 0 };
}
export function JourneyButton({ chapter }: { chapter?: ActiveChapter }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" aria-haspopup="dialog" className="jr-launch" onClick={() => setOpen(true)}>
        <AudioLines size={18} />
        电波之旅{chapter ? '　' + journeys[chapter].title : ''}
      </button>
      {open && createPortal(<Reader chapter={chapter} close={() => setOpen(false)} />, document.body)}
    </>
  );
}
function Reader({ chapter, close }: { chapter?: ActiveChapter; close: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const { onSelectChapter } = usePublication();
  const [position, setPosition] = useState(() => start(chapter));
  const { ch, index } = position;
  const book = journeys[ch];
  const scene = book.scenes[index];
  const total = book.scenes.length;
  const [info, setInfo] = useState(false);
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const [paused, setPaused] = useState(reduced);
  const article = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const el = dialog.current!;
    el.showModal();
    el.querySelector<HTMLButtonElement>('.jr-close')!.focus();
    return () => el.close();
  }, []);
  useLayoutEffect(() => {
    const el = article.current!;
    el.scrollTop = (el.children[index] as HTMLElement).offsetTop;
  }, [ch]);
  useEffect(() => {
    try {
      localStorage.setItem(bookmark, JSON.stringify(position));
    } catch {}
  }, [position]);
  function jump(next: ActiveChapter, i = 0) {
    setInfo(false);
    if (ch !== next) setPosition({ ch: next, index: i });
    else {
      const el = article.current!;
      el.scrollTo({
        top: (el.children[i] as HTMLElement).offsetTop,
        behavior: reduced || Math.abs(i - index) > 1 ? 'instant' : 'smooth',
      });
    }
  }
  function step(n: number) {
    if (index + n === total) jump(ch === 12 ? 1 : ((ch + 1) as ActiveChapter));
    else if (index + n < 0) {
      if (ch > 1) {
        const prev = (ch - 1) as ActiveChapter;
        jump(prev, journeys[prev].scenes.length - 1);
      }
    } else jump(ch, index + n);
  }
  return (
    <dialog
      className="jr"
      ref={dialog}
      aria-label="电波之旅"
      data-no-math="true"
      onCancel={(e) => {
        e.preventDefault();
        if (info) setInfo(false);
        else close();
      }}
      onKeyDown={(e) => {
        e.stopPropagation();
        if ((e.target as HTMLElement).matches('input,select') || e.altKey || e.metaKey || e.ctrlKey)
          return;
        if (['ArrowRight', 'ArrowLeft'].includes(e.key)) {
          e.preventDefault();
          step(e.key === 'ArrowRight' ? 1 : -1);
        }
      }}
    >
      <div className="jr-header">
        <strong>
          <AudioLines />
          电波之旅
        </strong>
        <select
          aria-label="选择叙事章节"
          value={ch}
          onChange={(e) => {
            jump(+e.target.value as ActiveChapter);
            dialog.current?.querySelector<HTMLButtonElement>('.jr-close')?.focus();
          }}
        >
          {BOOK_CHAPTERS.map(({ id }) => (
            <option key={id} value={id}>
              {pad(id)}　{journeys[id].title}
            </option>
          ))}
        </select>
        <button
          className="jr-info"
          aria-label="模型说明"
          aria-expanded={info}
          onClick={() => setInfo(!info)}
        >
          <Info size={17} />
          <span>模型说明</span>
        </button>
        <button className="jr-close" aria-label="关闭电波之旅" onClick={close}>
          <X />
        </button>
      </div>
      {info && (
        <div className="jr-note">
          <button aria-label="收起说明" onClick={() => setInfo(false)}>
            <X size={17} />
          </button>
          <b>模型与读图</b>
          <p>{book.conditions}</p>
          <p>可拖动滑块做对照。若想回到文中条件，请点复位箭头。左右方向键可切换场景。</p>
        </div>
      )}
      <div className="jr-spread">
        <Figure
          key={'figure-' + ch}
          ch={ch}
          index={index}
          paused={paused}
          toggle={() => setPaused(!paused)}
        />
        <div
          className="jr-prose"
          ref={article}
          key={ch}
          tabIndex={0}
          aria-label="滚动阅读"
          onClick={() => setInfo(false)}
          onScroll={(e) => {
            const el = e.currentTarget;
            const mid = el.scrollTop + el.clientHeight / 2;
            let i = 0;
            while (i + 1 < total && (el.children[i + 1] as HTMLElement).offsetTop <= mid) i++;
            if (i !== index) {
              setInfo(false);
              setPosition({ ch, index: i });
            }
          }}
        >
          {book.scenes.map((s, i) => (
            <div key={i} className="jr-scene" aria-hidden={i !== index}>
              <div>
                <div className="jr-label">
                  第 {pad(ch)} 章　/　{BOOK_CHAPTERS[ch - 1].shortTitle}
                </div>
                <h2>{s.title}</h2>
                <p>{s.body}</p>
                {i === total - 1 && <blockquote>{book.reflection}</blockquote>}
                <button
                  tabIndex={i === index ? 0 : -1}
                  onClick={() => {
                    close();
                    onSelectChapter(ch, s.section);
                  }}
                >
                  <BookOpen size={17} />
                  进入正文　§ {s.section}
                  <ArrowRight size={15} />
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>
      <div className="jr-nav">
        <button disabled={ch === 1 && index === 0} aria-label="上一幕" onClick={() => step(-1)}>
          <ArrowLeft size={20} />
        </button>
        <span aria-live="polite">
          {pad(index + 1)} / {pad(total)}
          <span className="jr-sr">{scene.title}</span>
        </span>
        <div className="jr-stops">
          {book.scenes.map((s, i) => (
            <button
              key={i}
              title={s.title}
              aria-label={s.title}
              aria-current={index === i ? 'step' : undefined}
              onClick={() => jump(ch, i)}
            />
          ))}
        </div>
        <small>
          {index === total - 1
            ? ch === 12
              ? '全书终幕'
              : '下一章　' + journeys[(ch + 1) as ActiveChapter].title
            : '在文字区向下滚动，或按 → 继续'}
        </small>
        <button className="jr-next" onClick={() => step(1)}>
          {index === total - 1 ? (ch === 12 ? '回到开篇' : '下一章') : '下一幕'}
          <ArrowRight size={18} />
        </button>
      </div>
    </dialog>
  );
}
function Figure({
  ch,
  index,
  paused,
  toggle,
}: {
  ch: ActiveChapter;
  index: number;
  paused: boolean;
  toggle: () => void;
}) {
  const book = journeys[ch],
    scene = book.scenes[index];
  const [min, max, step] = book.range;
  const [x, setX] = useState(scene.value);
  const [mode, setMode] = useState(scene.mode);
  const [running, play] = useState(false);
  const phase = useRef(0.19);
  const canvas = useRef<HTMLCanvasElement>(null);
  const motion = [4, 5, 6, 10, 11].includes(ch);
  // Only interpolate like-for-like experiments. A change of receiver or
  // frequency starts a new configuration at the exact reference value.
  const previous = useRef(scene);
  const transition = useRef(0);
  function stop() {
    cancelAnimationFrame(transition.current);
    play(false);
  }
  useLayoutEffect(() => {
    const was = previous.current;
    previous.current = scene;
    play(false);
    setMode(scene.mode);
    if (
      paused ||
      Math.abs(book.scenes.indexOf(was) - index) > 1 ||
      was.mode !== scene.mode ||
      was.value === scene.value
    ) {
      setX(scene.value);
      return;
    }
    const start = performance.now();
    const duration = ch === 1 ? Math.min(1600, Math.abs(scene.value - was.value) * 10) : 720;
    const begin = x;
    const change = (now: number) => {
      const t = Math.min(1, Math.max(0, (now - start) / duration));
      const progress = ch === 1 ? t : t * t * (3 - 2 * t);
      const next = begin + (scene.value - begin) * progress;
      setX(t === 1 ? scene.value : Number((min + step * Math.round((next - min) / step)).toFixed(5)));
      if (t < 1) transition.current = requestAnimationFrame(change);
    };
    transition.current = requestAnimationFrame(change);
    return () => cancelAnimationFrame(transition.current);
  }, [scene]);

  useLayoutEffect(() => {
    const c = canvas.current!.getContext('2d')!;
    const paint = () => draw(c, ch, x, mode, phase.current);
    paint();
    if (!motion || paused) return;
    let last = performance.now(),
      frame = 0;
    function tick(now: number) {
      if (now - last > 31) {
        phase.current = (phase.current + Math.min(100, now - last) / (ch === 11 ? 8300 : 5100)) % 1;
        last = now;
        paint();
      }
      frame = requestAnimationFrame(tick);
    }
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [ch, x, mode, paused, motion]);
  useEffect(() => {
    if (!running) return;
    const start = performance.now();
    const begin = x;
    const timer = setInterval(
      () => setX(Math.min(600, begin + Math.floor((performance.now() - start) / 20))),
      40,
    );
    return () => clearInterval(timer);
  }, [running]);
  useEffect(() => {
    if (x === 600) play(false);
  }, [x]);
  const metrics = readings(ch, x, mode);
  const playing = ch === 1 ? running : !paused;
  return (
    <div className="jr-figure">
      <canvas
        ref={canvas}
        width={1560}
        height={920}
        role="img"
        aria-label={scene.title + '。' + metrics.map((r) => r.join(' ')).join('，')}
      />
      <div className="jr-rail">
        <div className="jr-values">
          {metrics.map(([k, v]) => (
            <div key={k}>
              {k}
              <b>{v}</b>
            </div>
          ))}
        </div>
        <div className="jr-adjust">
          <label htmlFor="jr-param">
            {book.parameter}
            <span className="jr-readout">
              {x}
              {book.unit && ' ' + book.unit}
            </span>
          </label>
          <input
            id="jr-param"
            aria-label={book.parameter}
            aria-valuetext={x + ' ' + book.unit}
            type="range"
            min={min}
            max={max}
            step={step}
            value={x}
            onChange={(e) => {
              stop();
              setX(+e.target.value);
            }}
          />
          {(ch === 1 || motion) && (
            <button
              aria-label={playing ? '暂停' : ch === 1 ? '播放传输' : '播放'}
              title={playing ? '暂停' : '播放'}
              onClick={() => {
                cancelAnimationFrame(transition.current);
                if (ch !== 1) return toggle();
                if (x === 600) setX(0);
                play(!running);
              }}
            >
              {playing ? <Pause size={18} /> : <Play size={18} />}
            </button>
          )}
          <button
            title="恢复本幕参数"
            aria-label="恢复本幕参数"
            onClick={() => {
              stop();
              setMode(scene.mode);
              setX(scene.value);
            }}
          >
            <RotateCcw size={17} />
          </button>
        </div>
        {book.modes && (
          <div className="jr-modes">
            {book.modes.map((m, i) => (
              <button
                key={m}
                aria-pressed={mode === i}
                onClick={() => {
                  setMode(i);
                }}
              >
                {m}
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
