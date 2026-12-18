import carPhoto from '../../assets/images/monopole_scene_vehicle_1796736403757.webp';
import { withBaseUrl } from '../../utils/assetUrl.ts';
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
  Waves,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import {
  CH11_RATIO_CONTROL,
  HERO_STAGE_SPECS,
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

/** Short controls use typographic subscripts without re-typesetting live slider values. */
function indexed(text: string) {
  if (!text.includes('_')) return text;
  return text.split(/_([A-Za-z0-9]+)/).map((part, i) => i % 2 ? <sub key={i}>{part}</sub> : part);
}

export interface ChapterHeroStageProps {
  stageId: HeroStageId;
  controlledParam?: number;
  onParamChange?: (nextVal: number, mode: number) => void;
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
  const baseSpec = HERO_STAGE_SPECS[stageId];
  const [internalParam, setInternalParam] = useState<number>(baseSpec.defaultParam);
  const [mode, setMode] = useState<number>(baseSpec.defaultMode);
  const spec = stageId === 'ch11' && mode < 2 ? { ...baseSpec, ...CH11_RATIO_CONTROL } : baseSpec;
  const [playing, setPlaying] = useState(() =>
    typeof window === 'undefined' || !window.matchMedia?.('(prefers-reduced-motion: reduce)').matches,
  );
  const [fields, setFields] = useState(true);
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

  const roofMode = stageId === 'ch04' && mode >= 3;
  const paramLabel = stageId === 'ch04' && !roofMode ? ['振子总长 / λ', '间距调节', '匝数调节'][mode] : spec.paramLabel;
  // The physical whip length is independent of the other models’ dimensionless controls.
  const whipLength = useRef(spec.defaultParam);
  const parameterScale = roofMode ? 100 : 1;
  const parameterStep = roofMode ? .001 : spec.paramStep;
  const param = controlledParam !== undefined ? controlledParam : internalParam;
  const rangePct = useMemo(() => {
    const span = Math.max(1e-9, spec.paramMax - spec.paramMin);
    return Math.max(0, Math.min(100, ((param - spec.paramMin) / span) * 100));
  }, [param, spec.paramMax, spec.paramMin]);

  const setParam = (next: number) => {
    // A chapter 11 preset can also change units before this render completes.
    const bounds = stageId === 'ch11' && stateRef.current.mode < 2 ? CH11_RATIO_CONTROL : baseSpec;
    const clamped = Math.max(bounds.paramMin, Math.min(bounds.paramMax, next));
    stateRef.current.param = clamped;
    runtimeRef.current?.requestRender();
    if (controlledParam === undefined) {
      setInternalParam(clamped);
    }
    onParamChange?.(clamped, stateRef.current.mode);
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
    whipLength.current = spec.defaultParam;
    setInternalParam(spec.defaultParam);
    setMode(spec.defaultMode);
    setAxesVisible(false);
    setFields(true);
    setLabelsVisible(stageId !== 'cover');
    setWebglFailed(false);
  }, [stageId, spec.defaultMode, spec.defaultParam]);

  const annotations = useMemo<Hero3DAnnotation[]>(
    () => getHeroStageAnnotations(stageId, param, mode),
    [stageId, param, mode],
  );

  const stateRef = useRef({ param, mode, playing, fields });
  stateRef.current = { param, mode, playing, fields };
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
  const annoLineRefs = useRef<(SVGPolylineElement | null)[]>([]);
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
      const compact = w < 665;
      const statusH = compact ? host.parentElement?.querySelector<HTMLElement>('.h3d-status-strip')?.offsetHeight ?? 30 : 30;
      const top = stageId === 'ch11' ? 28 : 13;
      const bottom = h - Math.max(41, statusH + 16);
      const pads = compact ? 10 : Math.min(80, Math.max(17, w * .056));
      const visible: {
        card: HTMLDivElement; dot: HTMLSpanElement; line: SVGPolylineElement;
        ax: number; ay: number; width: number; height: number;
      }[] = [];

      for (let i = 0; i < items.length; i++) {
        const item = items[i];
        const card = annoCardRefs.current[i];
        const dot = annoDotRefs.current[i];
        const line = annoLineRefs.current[i];
        if (!card || !dot || !line) continue;
        project(...item.pos, pt, item.id);
        if (!pt.visible || pt.x < 0 || pt.x > w || pt.y < 0 || pt.y > h) {
          card.style.opacity = dot.style.opacity = line.style.opacity = '0';
          continue;
        }
        visible.push({card, dot, line, ax: pt.x, ay: pt.y, width: card.offsetWidth, height: card.offsetHeight});
      }

      // Reserve the middle of the stage for the instrument. Re-sort by projected
      // location after orbiting, including when the probe crosses the centre.
      visible.sort((a, b) => a.ax - b.ax);
      const split = Math.max(Math.floor(visible.length / 2),
        Math.min(Math.ceil(visible.length / 2), visible.filter(v => v.ax < w * .5).length));
      const sides = [visible.slice(0, split), visible.slice(split)];
      sides.forEach((side, right) => {
        side.sort((a, b) => a.ay - b.ay);
        side.forEach(({card, dot, line, ax, ay, width, height}, i) => {
          const fraction = side.length === 1 ? .43 : .21 + .47 * i / (side.length - 1);
          const lx = right ? w - pads - width : pads;
          const cy = compact
            ? (i === 0 ? top + height / 2 : bottom - height / 2)
            : Math.min(h - 67, Math.max(36, .26 * ay + .74 * fraction * h));
          const ly = cy - height / 2;
          const ex = compact ? lx + width * .5 : right ? lx : lx + width;
          const ey = compact ? cy + (i === 0 ? .5 : -.5) * height : cy;
          const elbow = compact ? ex : ex + .3 * (ax - ex);
          const bendY = compact ? ey + .18 * (ay - ey) : ey;

          dot.style.opacity = card.style.opacity = '1';
          dot.style.transform = `translate3d(${ax.toFixed(1)}px, ${ay.toFixed(1)}px, 0)`;
          card.style.transform = `translate3d(${lx.toFixed(1)}px, ${ly.toFixed(1)}px, 0)`;
          line.style.opacity = '.83';
          line.setAttribute('points', `${ex},${ey} ${elbow},${bendY} ${ax.toFixed(1)},${ay.toFixed(1)}`);
        });
      });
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
  }, [param, mode, playing, fields, labelsVisible, annotations]);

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

  const commitNumericDraft = () => {
    const parsed = Number.parseFloat(numericDraft);
    if (Number.isFinite(parsed)) {
      setParam((roofMode ? Math.round(parsed * 10) / 10 : parsed) / parameterScale);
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
      {/* Top Monograph Philosophy & Thesis Header */}
      <div className="h3d-header">
        <div className="h3d-head-copy">
          <div className="h3d-kicker-row">
            <span className="h3d-plate-code">{spec.plateCode}</span>
            <Formula className="h3d-formula-tag" tex={spec.modeFormulas?.[mode] ?? spec.formulaTex} annotateSymbols={false} />
          </div>
          <p className="h3d-philosophy">{stageId === 'ch04' && !roofMode
              ? ['拉长两臂，观察导线上的驻波和立体方向图。此处按各自最大场幅归一，4.1 再比较绝对读数。', '调整引向器间距，观察端射方向。示意图用于认结构，4.4 再用互耦模型计算前后比。', '调节圈数，观察轴向模的辐射方向。4.5 再比较相邻两圈的相位。'][mode]
              : spec.philosophy}</p>
        </div>

        <div className="h3d-head-tools">
          {!webglFailed && (
            <>
              <div className="h3d-tool-cluster" role="group" aria-label="观测视角与图层">
                {(
                  [
                    ['iso', '3D'],
                    ['front', spec.views?.front?.label ?? '正视'],
                    ['top', spec.views?.top?.label ?? '俯视'],
                  ] as const
                ).map(([key, label]) => (
                  <button
                    key={key}
                    type="button"
                    className={`h3d-icon-btn h3d-cam-btn${cameraPreset === key ? ' is-on' : ''}`}
                    onClick={() => {
                      setCameraPreset(key);
                      runtimeRef.current?.setCameraPreset(key, key === 'iso' ? undefined : spec.views?.[key]);
                    }}
                    aria-pressed={cameraPreset === key}
                    title={`切换至${label}观测视角`}
                  >
                    {label}
                  </button>
                ))}
                {stageId !== 'cover' && (
                  <button
                    type="button"
                    className={`h3d-icon-btn h3d-cam-btn${fields ? ' is-on' : ''}`}
                    onClick={() => setFields(f => !f)}
                    aria-pressed={fields}
                    aria-label="切换电磁场示意图层"
                    title={fields ? '隐藏场图，单独观察实物' : '叠加场图与传播路径'}
                  >
                    <Waves size={13} />
                    <span>场图</span>
                  </button>
                )}
                <button
                  type="button"
                  className={`h3d-icon-btn h3d-cam-btn${labelsVisible ? ' is-on' : ''}`}
                  onClick={() => setLabelsVisible((v) => !v)}
                  aria-pressed={labelsVisible}
                  aria-label="切换三维结构标注显示"
                  title="显示/隐藏实物部件与电磁场标注"
                >
                  <Tag size={12} />
                  <span>标注</span>
                </button>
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
                  className={`h3d-icon-btn${axesVisible ? ' is-on' : ''}`}
                  onClick={() => setAxesVisible((v) => !v)}
                  aria-pressed={axesVisible}
                  aria-label="切换三维球坐标轴显示"
                  title="显示或隐藏三维参考坐标轴"
                >
                  <Compass size={13} />
                </button>
                <button
                  type="button"
                  className="h3d-icon-btn"
                  onClick={() =>
                    setBackdropTheme((t) => (t === 'dark' ? 'light' : 'dark'))
                  }
                  aria-label={backdropTheme === 'dark' ? '切换浅纸色美术馆画布' : '切换暗夜天文台画布'}
                  title={backdropTheme === 'dark' ? '切换浅纸色美术馆画布' : '切换暗夜天文台画布'}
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

        <>
          {/* The fallback is rendered from this chapter's own default state. */}
          <div
            className="h3d-viewport-wrap"
            style={!expanded && viewportHeight ? { height: viewportHeight } : undefined}
          >
            {stageId === 'ch11' && <span className="h3d-map-credit">地表影像 · NASA Earth Observatory</span>}
            {webglFailed && stageId === 'ch11' ? (
              <div className="h3d-fallback">
                <img src={withBaseUrl('/hero3d/ch11.webp')} alt="短波天波路径静态示意" decoding="async" />
                <span>静态参考图。按当前设置，{computed.statusLine}。</span>
              </div>
            ) : webglFailed ? (
              <div className="h3d-fallback">
                <img
                  src={roofMode ? carPhoto : withBaseUrl(stageId === 'cover'
                    ? '/field-engraving.webp'
                    : '/hero3d/' + stageId + '.webp')}
                  alt={roofMode ? '车顶竖直杆状天线实物' : spec.title + '，默认参数下的静态示意图'}
                  decoding="async"
                />
                <span>{roofMode ? computed.statusLine + '。静态实物图，下方可调杆长。' : '三维加速不可用，图示为默认状态。下方参数和读数仍可调节。'}</span>
              </div>
            ) : (
              <>
                <span className="h3d-reticle-corner is-tl" aria-hidden="true" />
                <span className="h3d-reticle-corner is-tr" aria-hidden="true" />
                <span className="h3d-reticle-corner is-bl" aria-hidden="true" />
                <span className="h3d-reticle-corner is-br" aria-hidden="true" />
                <div ref={canvasHostRef} className="h3d-canvas-host" role="img"
                  aria-label={spec.title + '。' + computed.statusLine}
                  onDoubleClick={() => setCameraPreset('iso')}
                  onPointerMove={e => { if (e.buttons && cameraPreset !== 'iso') setCameraPreset('iso'); }}
                />
                {labelsVisible && annotations.length > 0 && (
                  <div className="h3d-anno-layer" aria-hidden="true">
                    <svg className="h3d-anno-leaders">
                      {annotations.map((item, idx) => (
                        <polyline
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
                        <strong className="h3d-anno-title">{item.label}</strong>
                        {item.sub && <span className="h3d-anno-sub">{item.sub}</span>}
                      </div>
                    ))}
                  </div>
                )}
                <div className="h3d-status-strip">
                  <span className="h3d-status-dot" aria-hidden="true" />
                  <span>{indexed(computed.statusLine)}</span>
                </div>
                <div className="h3d-orbit-hint">拖拽 360° 旋转 · 双击归位</div>
              </>
            )}
          </div>

          {/* Sleek Scientific Control & Tabular-Nums Readout Dock */}
          <div className="h3d-dock">
            <div className="h3d-controls-col">
              <div className="h3d-slider-row">
                <label className="h3d-slider-label" htmlFor={`h3d-range-${stageId}`}>
                  {indexed(paramLabel)}
                </label>
                <input
                  id={`h3d-range-${stageId}`}
                  type="range"
                  className="h3d-range"
                  style={{ '--range-pct': `${rangePct.toFixed(1)}%` } as CSSProperties}
                  min={spec.paramMin}
                  max={spec.paramMax}
                  step={parameterStep}
                  aria-valuetext={spec.paramFormat(param, mode)}
                  value={param}
                  onChange={(e) => setParam(parseFloat(e.target.value))}
                />
                {editingNumeric ? (
                  <input
                    type="number"
                    className="h3d-num-input"
                    min={spec.paramMin * parameterScale}
                    max={spec.paramMax * parameterScale}
                    step={parameterStep * parameterScale}
                    value={numericDraft}
                    autoFocus
                    aria-label={`精确输入${paramLabel}`}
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
                      setNumericDraft(String(Number((param * parameterScale).toFixed(4))));
                      setEditingNumeric(true);
                    }}
                  >
                    {indexed(spec.paramFormat(param, mode))}
                  </button>
                )}
              </div>

              <div className="h3d-presets-row">
                {spec.modeLabels &&
                  (stageId === 'ch04' ? [3, 4, 0, 1, 2] :
                    stageId === 'ch11' ? (mode < 2 ? [0, 1] : [2, 3]) :
                    spec.modeLabels.map((_, i) => i)).map(mIdx => (
                    <button
                      key={mIdx}
                      aria-pressed={mode === mIdx}
                      type="button"
                      className={`h3d-preset-btn is-mode-pill${mode === mIdx ? ' is-active' : ''}`}
                      onClick={() => {
                        if (roofMode) whipLength.current = stateRef.current.param;
                        stateRef.current.mode = mIdx;
                        setMode(mIdx);
                        if (stageId === 'ch04' && !roofMode && mIdx >= 3) {
                          setParam(whipLength.current);
                        } else {
                          runtimeRef.current?.requestRender();
                        }
                      }}
                    >
                      {spec.modeLabels![mIdx]}
                    </button>
                  ))}

                {stageId !== 'ch04' && spec.modeLabels && spec.presets.length > 0 && (
                  <span className="h3d-preset-divider" aria-hidden="true" />
                )}

                {!roofMode && spec.presets.map((preset) => {
                  const active = stageId === 'ch11'
                    ? Math.abs(param - preset.param) < 1e-6 && (preset.id === 'fixed') === (mode >= 2)
                    : Math.abs(param - preset.param) <= spec.paramStep * 1.6 &&
                      (preset.mode === undefined || preset.mode === mode);
                  return (
                    <button
                      key={preset.id}
                      type="button"
                      className={`h3d-preset-btn${active ? ' is-active' : ''}`}
                      aria-pressed={stageId === 'ch11' ? active : undefined}
                      onClick={() => {
                        if (preset.mode !== undefined) {
                          const nextMode = stageId === 'ch11' && preset.id === 'fixed'
                            ? 2 + mode % 2 : preset.mode;
                          stateRef.current.mode = nextMode;
                          setMode(nextMode);
                        }
                        setParam(preset.param);
                      }}
                    >
                      {indexed(preset.label)}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="h3d-readouts-grid">
              {computed.readouts.map((r) => (
                <div key={r.label} className="h3d-readout-cell" data-accent={r.accent ?? 'cyan'}>
                  <span className="h3d-readout-label">{indexed(r.label)}</span>
                  <div className="h3d-readout-val" data-accent={r.accent ?? 'cyan'}>
                    <span>{r.value}</span>
                    {r.unit && <span className="h3d-readout-unit">{r.unit}</span>}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </>
    </section>
  );
});
