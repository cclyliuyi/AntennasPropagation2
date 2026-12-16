import { Formula } from '../Formula.tsx';
import { memo, useEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import {
  Compass,
  Maximize2,
  Minimize2,
  Moon,
  Pause,
  Play,
  RotateCcw,
  Sun,
  Tag,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import {
  HERO_STAGE_SPECS,
  ch04Geometry,
  computeHeroStageReadouts,
  type HeroStageId,
} from '../../utils/heroStagePhysics.ts';
import { ensureHero3DStyles } from '../../styles/hero3dCss.ts';
import { getHeroStageAnnotations, type Hero3DAnnotation } from './sceneAnnotations.ts';
import type {
  HeroBackdropTheme,
  HeroCameraPreset,
  HeroRuntimeHandle,
  HeroSceneBuilder,
  Project3DTo2DFn,
  ProjectedPoint,
} from './threeRuntime.ts';

// Keep KaTeX out of Chinese prose, including live values and projected labels.
const StageText = memo(function StageText({ text }: { text: string }) {
  return <>{text.split('$').map((part, i) => i % 2 ? <Formula key={i} tex={part} /> : part)}</>;
});

const PART1_STAGES = new Set<HeroStageId>([
  'cover',
  'ch01',
  'ch02',
  'ch03',
  'ch04',
  'ch05',
  'ch06',
]);

async function loadSceneBuilder(stageId: HeroStageId): Promise<HeroSceneBuilder> {
  if (PART1_STAGES.has(stageId)) {
    const mod = await import('./sceneBuildersPart1.ts');
    switch (stageId) {
      case 'cover':
        return mod.buildCoverScene;
      case 'ch01':
        return mod.buildCh01Scene;
      case 'ch02':
        return mod.buildCh02Scene;
      case 'ch03':
        return mod.buildCh03Scene;
      case 'ch04':
        return mod.buildCh04Scene;
      case 'ch05':
        return mod.buildCh05Scene;
      case 'ch06':
        return mod.buildCh06Scene;
      default:
        return mod.buildCoverScene;
    }
  }
  const mod = await import('./sceneBuildersPart2.ts');
  switch (stageId) {
    case 'ch07':
      return mod.buildCh07Scene;
    case 'ch08':
      return mod.buildCh08Scene;
    case 'ch09':
      return mod.buildCh09Scene;
    case 'ch10':
      return mod.buildCh10Scene;
    case 'ch11':
      return mod.buildCh11Scene;
    case 'ch12':
      return mod.buildCh12Scene;
    default:
      return mod.buildCh12Scene;
  }
}

/** Detect active textbook theme ('light' | 'dark') across main document and Chapter 5 iframe portal. */
function detectHostBookTheme(portalDoc?: Document): HeroBackdropTheme {
  if (typeof document === 'undefined') return 'light';
  const candidates: (Document | null | undefined)[] = [portalDoc, document];
  try {
    if (window.parent && window.parent !== window && window.parent.document) {
      candidates.unshift(window.parent.document);
    }
  } catch {
    // Ignore cross-origin parent frame access if any
  }
  for (const d of candidates) {
    const attr = d?.documentElement?.dataset?.theme;
    if (attr === 'dark' || attr === 'light') return attr;
  }
  if (
    typeof window !== 'undefined' &&
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-color-scheme: dark)').matches
  ) {
    return 'dark';
  }
  return 'light';
}

export interface ChapterHeroStageProps {
  stageId: HeroStageId;
  controlledParam?: number;
  onParamChange?: (nextVal: number) => void;
  compact?: boolean;
  viewportHeight?: number;
  portalDocument?: Document;
}

export const ChapterHeroStage = memo(function ChapterHeroStage({
  stageId,
  controlledParam,
  onParamChange,
  compact = false,
  viewportHeight,
  portalDocument,
}: ChapterHeroStageProps) {
  const spec = HERO_STAGE_SPECS[stageId];
  const [internalParam, setInternalParam] = useState<number>(spec.defaultParam);
  const [mode, setMode] = useState<number>(spec.defaultMode);
  const [playing, setPlaying] = useState(() =>
    typeof window === 'undefined' || !window.matchMedia('(prefers-reduced-motion: reduce)').matches,
  );
  const [webglFailed, setWebglFailed] = useState<boolean>(false);
  const [axesVisible, setAxesVisible] = useState(false);
  const [labelsVisible, setLabelsVisible] = useState<boolean>(stageId !== 'cover');
  const [cameraPreset, setCameraPreset] = useState<HeroCameraPreset>('iso');
  const [backdropTheme, setBackdropTheme] = useState<HeroBackdropTheme>(() =>
    detectHostBookTheme(portalDocument),
  );
  const [expanded, setExpanded] = useState<boolean>(false);
  const [editingNumeric, setEditingNumeric] = useState<boolean>(false);
  const [numericDraft, setNumericDraft] = useState<string>('');

  const wire = stageId === 'ch04' && mode !== 0;
  const paramLabel = wire ? (mode === 1 ? '引向器间距 $d$' : '螺旋匝数 $N$') : spec.paramLabel;
  const equation = wire ? (mode === 1 ? 'd/\\lambda' : 'C\\approx\\lambda') : spec.formulaLabel;
  const param = controlledParam !== undefined ? controlledParam : internalParam;
  const inputValue = wire ? (mode === 1 ? ch04Geometry(param).dLam : ch04Geometry(param).turns) : param;
  const inputBounds = wire ? (mode === 1 ? [.15, .35, .001] : [4, 10, 1]) : [spec.paramMin, spec.paramMax, spec.paramStep];
  const rangePct = 100 * (inputValue - inputBounds[0]) / (inputBounds[1] - inputBounds[0]);

  const setParam = (next: number) => {
    const clamped = Math.max(spec.paramMin, Math.min(spec.paramMax, next));
    stateRef.current.param = clamped;
    runtimeRef.current?.requestRender();
    if (controlledParam === undefined) {
      setInternalParam(clamped);
    }
    onParamChange?.(clamped);
  };

  // Inject styles into active document (or Ch05 iframe document)
  useEffect(() => {
    ensureHero3DStyles(portalDocument ?? document);
  }, [portalDocument]);

  // Automatically follow global textbook Light/Dark theme switches
  useEffect(() => {
    setBackdropTheme(detectHostBookTheme(portalDocument));
    const targets: HTMLElement[] = [];
    if (document.documentElement) targets.push(document.documentElement);
    if (portalDocument?.documentElement && portalDocument.documentElement !== document.documentElement) {
      targets.push(portalDocument.documentElement);
    }
    try {
      const parentRoot = window.parent?.document?.documentElement;
      if (parentRoot && !targets.includes(parentRoot)) targets.push(parentRoot);
    } catch {
      // Ignore
    }
    if (targets.length === 0 || typeof MutationObserver === 'undefined') return;
    const obs = new MutationObserver(() => {
      setBackdropTheme(detectHostBookTheme(portalDocument));
    });
    for (const el of targets) {
      obs.observe(el, { attributes: true, attributeFilter: ['data-theme'] });
    }
    return () => obs.disconnect();
  }, [portalDocument]);

  // Reset local defaults if stageId ever changes
  useEffect(() => {
    setInternalParam(spec.defaultParam);
    setMode(spec.defaultMode);
    setAxesVisible(false);
    setLabelsVisible(stageId !== 'cover');
    setWebglFailed(false);
  }, [stageId, spec.defaultMode, spec.defaultParam]);

  const annotations = useMemo<Hero3DAnnotation[]>(
    () => getHeroStageAnnotations(stageId, param, mode),
    [stageId, param, mode],
  );

  const stateRef = useRef({ param, mode, playing });
  stateRef.current = { param, mode, playing };
  const themeRef = useRef<HeroBackdropTheme>(backdropTheme);
  themeRef.current = backdropTheme;
  const axesRef = useRef<boolean>(axesVisible);
  axesRef.current = axesVisible;
  const labelsVisibleRef = useRef<boolean>(labelsVisible);
  labelsVisibleRef.current = labelsVisible;
  const annotationsRef = useRef<Hero3DAnnotation[]>(annotations);
  annotationsRef.current = annotations;

  const canvasHostRef = useRef<HTMLDivElement | null>(null);
  const runtimeRef = useRef<HeroRuntimeHandle | null>(null);
  const annoCardRefs = useRef<(HTMLDivElement | null)[]>([]);
  const annoDotRefs = useRef<(HTMLSpanElement | null)[]>([]);
  const annoLineRefs = useRef<(SVGLineElement | null)[]>([]);
  const projScratchRef = useRef<ProjectedPoint>({ x: 0, y: 0, visible: false });

  useEffect(() => {
    if (webglFailed) return;
    const host = canvasHostRef.current;
    if (!host) return;

    const win = host.ownerDocument.defaultView ?? window;
    let cancelled = false;
    let handle: HeroRuntimeHandle | null = null;
    let rafId = 0;

    const handleProjectFrame = (project: Project3DTo2DFn, w: number, h: number) => {
      if (!labelsVisibleRef.current) return;
      const items = annotationsRef.current;
      const pt = projScratchRef.current;
      const padX = 14;
      const topSafe = 16;
      const bottomSafe = Math.max(82, h - 56);
      const placed: { x: number; y: number; w: number; h: number }[] = [];

      for (let i = 0; i < items.length; i++) {
        const item = items[i];
        const card = annoCardRefs.current[i];
        const dot = annoDotRefs.current[i];
        const line = annoLineRefs.current[i];
        if (!card || !dot || !line) continue;

        project(item.pos[0], item.pos[1], item.pos[2], pt, item.id);
        const inBounds =
          pt.visible && pt.x >= -16 && pt.x <= w + 16 && pt.y >= -16 && pt.y <= h + 16;

        if (!inBounds) {
          card.style.opacity = '0';
          dot.style.opacity = '0';
          line.style.opacity = '0';
          continue;
        }

        const ax = Math.max(8, Math.min(w - 8, pt.x));
        const ay = Math.max(8, Math.min(h - 8, pt.y));
        const cardW = card.offsetWidth || 138;
        const cardH = card.offsetHeight || (item.sub ? 36 : 24);

        // Prefer the margins. Keep labels on moving waveforms steady so the
        // leader can track its target without obscuring the experiment.
        const narrow = w < 590;
        const placeLeft = ax < w * 0.46;
        const gap = narrow ? 15 : 62;
        const position = item.dock;
        let lx = ax + (placeLeft ? -cardW-gap : gap);
        let ly = ay - cardH*.5 - 18;
        if (position) {
          lx = position[0] * w - cardW/2;
          ly = position[1] * (h - 44) - cardH/2;
        } else if (narrow) {
          ly = ay < h*.49 ? ay - cardH - 37 : ay + 28;
        }
        lx = Math.max(padX, Math.min(w - cardW - padX, lx));
        const candidates = [ly, ...placed.flatMap(p => [p.y-cardH-7, p.y+p.h+7]), topSafe, bottomSafe-cardH];
        const desired = ly;
        const free = candidates.map(y => Math.max(topSafe, Math.min(bottomSafe-cardH,y)))
          .filter(y => placed.every(p => lx >= p.x+p.w+6 || lx+cardW+6 <= p.x || y >= p.y+p.h+6 || y+cardH+6 <= p.y));
        ly = free.sort((a,b) => Math.abs(a-desired)-Math.abs(b-desired))[0] ?? topSafe;
        placed.push({ x: lx, y: ly, w: cardW, h: cardH });

        const attachX = Math.max(lx, Math.min(lx+cardW, ax));
        const attachY = Math.max(ly, Math.min(ly+cardH, ay));

        dot.style.opacity = item.dock && stageId === 'ch01' ? '0' : '1';
        dot.style.transform = `translate3d(${ax.toFixed(1)}px, ${ay.toFixed(1)}px, 0)`;

        card.style.opacity = '1';
        card.style.transform = `translate3d(${Math.round(lx)}px, ${Math.round(ly)}px, 0)`;

        line.style.opacity = '0.78';
        line.setAttribute('x1', ax.toFixed(1));
        line.setAttribute('y1', ay.toFixed(1));
        line.setAttribute('x2', attachX.toFixed(1));
        line.setAttribute('y2', attachY.toFixed(1));
      }
    };

    Promise.all([import('./threeRuntime.ts'), loadSceneBuilder(stageId)])
      .then(([runtimeMod, buildScene]) => {
        if (cancelled) return;
        rafId = win.requestAnimationFrame(() => {
          if (cancelled) return;
          try {
            handle = runtimeMod.mountHeroObservatory({
              container: host,
              cameraPos: spec.cameraPos,
              cameraTarget: spec.cameraTarget,
              buildScene,
              getState: () => stateRef.current,
              initialTheme: themeRef.current,
              onContextLost: () => setWebglFailed(true),
              onProjectFrame: handleProjectFrame,
            });
            runtimeRef.current = handle;
            handle.setAxesVisible(axesRef.current);
            handle.setBackdropTheme(themeRef.current);
          } catch {
            setWebglFailed(true);
          }
        });
      })
      .catch(() => {
        if (!cancelled) setWebglFailed(true);
      });

    return () => {
      cancelled = true;
      if (rafId) win.cancelAnimationFrame(rafId);
      runtimeRef.current = null;
      handle?.dispose();
    };
  }, [stageId, spec.cameraPos, spec.cameraTarget, webglFailed]);

  useEffect(() => {
    annoCardRefs.current.length = annotations.length;
    annoDotRefs.current.length = annotations.length;
    annoLineRefs.current.length = annotations.length;
    runtimeRef.current?.requestRender();
  }, [param, mode, playing, labelsVisible, annotations]);

  useEffect(() => {
    runtimeRef.current?.setAxesVisible(axesVisible);
  }, [axesVisible]);

  useEffect(() => {
    runtimeRef.current?.setBackdropTheme(backdropTheme);
  }, [backdropTheme]);

  // Escape exits fullscreen observatory mode cleanly
  useEffect(() => {
    if (!expanded) return;
    const win = (portalDocument ?? document).defaultView ?? window;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setExpanded(false);
    };
    win.addEventListener('keydown', onKey);
    return () => win.removeEventListener('keydown', onKey);
  }, [expanded, portalDocument]);

  const setPhysicalValue = (value: number) => {
    const [min, max] = inputBounds;
    setParam(wire ? .2 + 1.05 * (value - min) / (max - min) : Number(value.toFixed(6)));
  };

  const commitNumericDraft = () => {
    const parsed = Number.parseFloat(numericDraft);
    if (Number.isFinite(parsed)) {
      const [min, max, step] = inputBounds;
      const value = Math.max(min, Math.min(max, min + step * Math.round((parsed - min) / step)));
      setPhysicalValue(value);
    }
    setEditingNumeric(false);
  };

  const computed = useMemo(
    () => computeHeroStageReadouts(stageId, param, mode),
    [stageId, param, mode],
  );

  return (
    <section
      className={`h3d-shell${compact ? ' h3d-compact' : ''}${backdropTheme === 'light' ? ' is-light-canvas' : ''}${expanded ? ' is-expanded' : ''}`}
      aria-label={`${spec.plateCode} ${spec.title}`}
      data-hero3d-stage={stageId}
      data-no-math="true"
    >
      <div className="h3d-header">
        <div className="h3d-head-copy">
          <div className="h3d-kicker-row">
            <span className="h3d-plate-code">{spec.plateCode}</span>
            <span className="h3d-formula-tag"><Formula tex={equation} /></span>
          </div>
          <p className="h3d-philosophy"><StageText text={spec.philosophy} /></p>
        </div>

        <div className="h3d-head-tools">
          {!webglFailed && (
            <>
              <div className="h3d-tool-cluster" role="group" aria-label="三维经典观测视角">
                {(
                  [
                    ['iso', '立体'],
                    ['e-plane', '正视'],
                    ['h-plane', '俯视'],
                  ] as const
                ).map(([key, label]) => (
                  <button
                    key={key}
                    type="button"
                    className={`h3d-icon-btn h3d-cam-btn${cameraPreset === key ? ' is-on' : ''}`}
                    onClick={() => {
                      setCameraPreset(key);
                      runtimeRef.current?.setCameraPreset(key);
                    }}
                    aria-pressed={cameraPreset === key}
                    title={`切换至${label}观测视角`}
                  >
                    {label}
                  </button>
                ))}
              </div>

              <div className="h3d-tool-cluster" role="group" aria-label="镜头与画布控制">
                <button
                  type="button"
                  className="h3d-icon-btn"
                  onClick={() => runtimeRef.current?.zoomBy(0.84)}
                  aria-label="放大三维视角"
                  title="拉近镜头 (+ / Ctrl+滚轮)"
                >
                  <ZoomIn size={13} />
                </button>
                <button
                  type="button"
                  className="h3d-icon-btn"
                  onClick={() => runtimeRef.current?.zoomBy(1.19)}
                  aria-label="缩小三维视角"
                  title="拉远镜头 (− / Ctrl+滚轮)"
                >
                  <ZoomOut size={13} />
                </button>
                <button
                  type="button"
                  className={`h3d-icon-btn h3d-cam-btn${labelsVisible ? ' is-on' : ''}`}
                  onClick={() => setLabelsVisible((v) => !v)}
                  aria-pressed={labelsVisible}
                  aria-label="切换三维结构标注显示"
                  title="显示或隐藏实物部件与电磁场标注"
                >
                  <Tag size={12} />
                  <span className="h3d-tag-text">标注</span>
                </button>
                <button
                  type="button"
                  className={`h3d-icon-btn${axesVisible ? ' is-on' : ''}`}
                  onClick={() => setAxesVisible((v) => !v)}
                  aria-pressed={axesVisible}
                  aria-label="切换三维球坐标轴显示"
                  title="显示或隐藏坐标轴"
                >
                  <Compass size={13} />
                </button>
                <button
                  type="button"
                  className="h3d-icon-btn"
                  onClick={() =>
                    setBackdropTheme((t) => (t === 'dark' ? 'light' : 'dark'))
                  }
                  aria-label={backdropTheme === 'dark' ? '切换浅色背景' : '切换深色背景'}
                  title={backdropTheme === 'dark' ? '切换浅色背景' : '切换深色背景'}
                >
                  {backdropTheme === 'dark' ? <Sun size={13} /> : <Moon size={13} />}
                </button>
                <button
                  type="button"
                  className={`h3d-icon-btn${!playing ? ' is-on' : ''}`}
                  onClick={() => setPlaying((p) => !p)}
                  aria-label={playing ? '暂停物理演化' : '继续物理演化'}
                  title={playing ? '暂停演化' : '继续演化'}
                >
                  {playing ? <Pause size={13} /> : <Play size={13} />}
                </button>
                <button
                  type="button"
                  className="h3d-icon-btn"
                  onClick={() => {
                    setCameraPreset('iso');
                    runtimeRef.current?.resetCamera();
                  }}
                  aria-label="重置三维视角"
                  title="重置视角 (双击画布)"
                >
                  <RotateCcw size={13} />
                </button>
                <button
                  type="button"
                  className="h3d-icon-btn"
                  onClick={() => setExpanded((e) => !e)}
                  aria-label={expanded ? '退出放大观测' : '全屏放大观测'}
                  title={expanded ? '退出全屏 (Esc)' : '全屏放大观测'}
                >
                  {expanded ? <Minimize2 size={13} /> : <Maximize2 size={13} />}
                </button>
              </div>
            </>
          )}
        </div>
      </div>

      <div
        className="h3d-viewport-wrap"
        style={!expanded && viewportHeight ? { height: viewportHeight } : undefined}
      >
        {webglFailed ? (
          <div className="h3d-fallback">
            <strong>{spec.title}</strong>
            <span>三维加速不可用。下方参数与计算读数仍可使用。</span>
          </div>
        ) : (
          <>
            <div ref={canvasHostRef} className="h3d-canvas-host" />
            {labelsVisible && annotations.length > 0 && (
              <div className="h3d-anno-layer" aria-hidden="true">
                <svg className="h3d-anno-leaders">
                  {annotations.map((item, idx) => (
                    <line
                      key={item.id}
                      ref={(el) => {
                        annoLineRefs.current[idx] = el;
                      }}
                      className="h3d-anno-line"
                      data-accent={item.accent ?? 'pine'}
                    />
                  ))}
                </svg>
                {annotations.map((item, idx) => (
                  <span
                    key={`${item.id}-dot`}
                    ref={(el) => {
                      annoDotRefs.current[idx] = el;
                    }}
                    className="h3d-anno-dot"
                    data-accent={item.accent ?? 'pine'}
                  />
                ))}
                {annotations.map((item, idx) => (
                  <div
                    key={`${item.id}-card`}
                    ref={(el) => {
                      annoCardRefs.current[idx] = el;
                    }}
                    className="h3d-anno-card"
                    data-accent={item.accent ?? 'pine'}
                  >
                    <strong className="h3d-anno-title"><StageText text={item.label} /></strong>
                    {item.sub && <span className="h3d-anno-sub"><StageText text={item.sub} /></span>}
                  </div>
                ))}
              </div>
            )}
            <div className="h3d-status-strip">
              <span className="h3d-status-dot" aria-hidden="true" />
              <span><StageText text={computed.statusLine} /></span>
            </div>
            <div className="h3d-orbit-hint">拖动旋转 · 双击复位</div>
          </>
        )}
      </div>

      <div className="h3d-dock">
        <div className="h3d-controls-col">
          <div className="h3d-slider-row">
            <label className="h3d-slider-label" htmlFor={`h3d-range-${stageId}`}>
              <StageText text={paramLabel} />
            </label>
            <input
              id={`h3d-range-${stageId}`}
              type="range"
              className="h3d-range"
              style={{ '--range-pct': `${rangePct.toFixed(1)}%` } as CSSProperties}
              min={inputBounds[0]}
              max={inputBounds[1]}
              step={inputBounds[2]}
              value={inputValue}
              onChange={(e) => setPhysicalValue(e.target.valueAsNumber)}
            />
            {editingNumeric ? (
              <input
                type="number"
                className="h3d-num-input"
                min={inputBounds[0]}
                max={inputBounds[1]}
                step={inputBounds[2]}
                value={numericDraft}
                autoFocus
                aria-label={'精确输入' + paramLabel.split('$')[0]}
                onChange={(e) => setNumericDraft(e.target.value)}
                onBlur={commitNumericDraft}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') commitNumericDraft();
                  if (e.key === 'Escape') setEditingNumeric(false);
                }}
              />
            ) : (
              <button
                type="button"
                className="h3d-slider-val h3d-slider-val-btn"
                title="点击直接输入精确数值"
                onClick={() => {
                  setNumericDraft(String(Number(inputValue.toFixed(4))));
                  setEditingNumeric(true);
                }}
              >
                <Formula tex={spec.paramFormat(param, mode)} />
              </button>
            )}
          </div>

          <div className="h3d-presets-row">
            {spec.modeLabels &&
              spec.modeLabels.map((mLabel, mIdx) => (
                <button
                  key={mLabel}
                  aria-pressed={mode === mIdx}
                  type="button"
                  className={`h3d-preset-btn is-mode-pill${mode === mIdx ? ' is-active' : ''}`}
                  onClick={() => {
                    stateRef.current.mode = mIdx;
                    setMode(mIdx);
                    runtimeRef.current?.requestRender();
                  }}
                >
                  <StageText text={mLabel} />
                </button>
              ))}

            {spec.modeLabels && spec.presets.length > 0 && (
              <span className="h3d-preset-divider" aria-hidden="true" />
            )}

            {spec.presets.map((preset) => {
              const active =
                Math.abs(param - preset.param) < spec.paramStep * 0.49 &&
                (preset.mode === undefined || preset.mode === mode);
              return (
                <button
                  key={preset.id}
                  aria-pressed={active}
                  type="button"
                  className={`h3d-preset-btn${active ? ' is-active' : ''}`}
                  onClick={() => {
                    if (preset.mode !== undefined) {
                      stateRef.current.mode = preset.mode;
                      setMode(preset.mode);
                    }
                    setParam(preset.param);
                  }}
                >
                  <StageText text={preset.label} />
                </button>
              );
            })}
          </div>
        </div>

        <div className="h3d-readouts-grid">
          {computed.readouts.map((r) => (
            <div key={r.label} className="h3d-readout-cell" data-accent={r.accent ?? 'cyan'}>
              <span className="h3d-readout-label"><StageText text={r.label} /></span>
              <div className="h3d-readout-val" data-accent={r.accent ?? 'cyan'}>
                <Formula tex={r.unit ? r.value + '\\,\\mathrm{' + r.unit + '}' : r.value} />
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
});
