import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { scrollToChapterTarget } from '../scrollToChapterTarget.ts';
import {
  adoptRoute,
  decodeDesign,
  defaults,
  designKey,
  editRoute,
  fieldOf,
  isRoute,
  profileOf,
  terrainNames,
  validDesign,
  type Route,
  type Routes,
} from './design.ts';
import { observe } from './road.ts';
import { GROUND_PRESETS } from '../../kernel/propGround/groundrefl.ts';

function initial() {
  try {
    return decodeDesign(localStorage.getItem(designKey));
  } catch {
    return decodeDesign(null);
  }
}

function useBook() {
  const [book, update] = useState(initial);
  const [temporary, setTemporary] = useState(false);
  const [edgeRequest, requestEdge] = useState(0);
  useEffect(() => {
    try {
      localStorage.setItem(designKey, JSON.stringify(book));
      setTemporary(false);
    } catch {
      setTemporary(true);
    }
  }, [book]);

  const openRoute = useCallback((route: unknown, draft?: unknown) => {
    if (isRoute(route)) {
      update((prev) => ({
        ...prev,
        route,
        draft: validDesign(route, draft) ? { ...prev.draft, [route]: draft } : prev.draft,
      }));
    }
    requestAnimationFrame(() => scrollToChapterTarget('ch09-w'));
  }, []);
  const openEdge = useCallback(() => {
    requestEdge((v) => v + 1);
    requestAnimationFrame(() => scrollToChapterTarget('ch09-s6'));
  }, []);
  return { book, update, temporary, openRoute, edgeRequest, openEdge };
}

// Dragging a handset should not render the entire chapter or rebuild the
// unrelated relay profile. Share actions separately from route-specific state.
type Book = ReturnType<typeof useBook>;
type RouteState = {
  draft: Routes[Route];
  saved?: Routes[Route];
  previous?: Routes[Route];
  update: Book['update'];
};
const BookContext = createContext<Book | null>(null);
const NavigationContext = createContext<Pick<Book, 'openRoute' | 'openEdge' | 'edgeRequest'> | null>(null);
const routeContexts = {
  W1: createContext<RouteState | null>(null),
  W2: createContext<RouteState | null>(null),
  W3: createContext<RouteState | null>(null),
};

function RouteProvider({ route, book: state, children }: { route: Route; book: Book; children: ReactNode }) {
  const { book, update } = state;
  const draft = book.draft[route],
    saved = book.saved[route],
    previous = book.previous[route];
  const data = useMemo(() => ({ draft, saved, previous, update }), [draft, saved, previous, update]);
  const Context = routeContexts[route];
  return <Context.Provider value={data}>{children}</Context.Provider>;
}

export function DesignProvider({ children }: { children: ReactNode }) {
  const state = useBook();
  const { openRoute, openEdge, edgeRequest } = state;
  const nav = useMemo(() => ({ openRoute, openEdge, edgeRequest }), [openRoute, openEdge, edgeRequest]);
  return (
    <NavigationContext.Provider value={nav}>
      <BookContext.Provider value={state}>
        <RouteProvider route="W1" book={state}>
          <RouteProvider route="W2" book={state}>
            <RouteProvider route="W3" book={state}>
              {children}
            </RouteProvider>
          </RouteProvider>
        </RouteProvider>
      </BookContext.Provider>
    </NavigationContext.Provider>
  );
}

export function useDesignNavigation() {
  const ctx = useContext(NavigationContext);
  if (!ctx) throw new Error('Missing chapter 9 DesignProvider');
  return ctx;
}

export function useDesignBook() {
  const ctx = useContext(BookContext);
  if (!ctx) throw new Error('Missing chapter 9 DesignProvider');
  return ctx;
}

export function useRouteDesign<T extends Route>(route: T) {
  const state = useContext(routeContexts[route]);
  if (!state) throw new Error('Missing chapter 9 DesignProvider');
  const { update } = state;
  const patch = useCallback(
    (changes: Partial<Routes[T]>) => {
      update((prev) => editRoute(prev, route, changes));
    },
    [route, update],
  );
  const replace = useCallback(
    (next: Routes[T]) => {
      if (validDesign(route, next)) update((prev) => ({ ...prev, draft: { ...prev.draft, [route]: next } }));
    },
    [route, update],
  );
  return {
    draft: state.draft as Routes[T],
    saved: state.saved as Routes[T] | undefined,
    previous: state.previous as Routes[T] | undefined,
    patch,
    replace,
  };
}

const names = { W1: '微波接力', W2: '近地双径', W3: '中波广播' };
const labs = { W1: 'ch09-s3', W2: 'ch09-s5', W3: 'ch09-s7' };
function describe(d: Routes[Route]) {
  if ('customPts' in d) {
    const p = profileOf(d);
    return (
      terrainNames[d.preset] +
      ' · ' +
      d.freqGhz +
      ' GHz / ' +
      d.dKm +
      ' km · ' +
      d.h1 +
      ' / ' +
      d.h2 +
      ' m · 净空 ' +
      p.worst.ratio.toFixed(2) +
      ' r₁ · 总损耗 ' +
      p.totalLossDb.toFixed(2) +
      ' dB'
    );
  }
  if ('hr' in d) {
    return (
      d.freqMhz +
      ' MHz / ' +
      d.dM.toFixed(2) +
      ' m · ' +
      d.ht.toFixed(1) +
      ' / ' +
      d.hr.toFixed(3) +
      ' m · ' +
      (d.reflection ? '双径' : '直达') +
      '损耗 ' +
      observe(d).lossDb.toFixed(2) +
      ' dB'
    );
  }
  const { valid, field } = fieldOf(d);
  return (
    GROUND_PRESETS[d.groundId].label +
    ' · ' +
    d.freqMhz.toFixed(2) +
    ' MHz / ' +
    d.dKm.toFixed(1) +
    ' km · ' +
    d.pKw.toFixed(1) +
    ' kW · ' +
    (valid ? '场强 ' + field.eMvPerM.toFixed(3) + ' mV/m' : '模型不适用')
  );
}

export function DesignActions({ route, workshop = false }: { route: Route; workshop?: boolean }) {
  const { update, openRoute, temporary, openEdge } = useDesignBook();
  const { draft, saved, previous, replace } = useRouteDesign(route);
  const same = !!saved && JSON.stringify(draft) === JSON.stringify(saved);
  const reference = same ? previous : saved;
  const comparison = useMemo(() => reference && describe(reference), [reference]);
  return (
    <div className="ch9-keep" data-no-math="true" data-design={route}>
      <div>
        <b>
          {route}　{names[route]}
        </b>
        <span aria-live="polite">
          {temporary
            ? '仅在本页保留'
            : same
              ? '已采用，继续调参可对照'
              : saved
                ? '正在试调，已采用值保留'
                : '试调与' + (workshop ? '原实验' : '9.7') + '同步'}
        </span>
        {comparison && (
          <small>
            {same ? '上一版' : '已采用'}　{comparison}
          </small>
        )}
      </div>
      <div className="ch9-buttons">
        <button
          type="button"
          className="ibtn sm"
          disabled={same}
          onClick={() => update((prev) => adoptRoute(prev, route))}
        >
          采用这次设计
        </button>
        {saved && !same && (
          <button type="button" className="ibtn sm" onClick={() => replace(saved)}>
            恢复已采用值
          </button>
        )}
        {previous && same && (
          <button
            type="button"
            className="ibtn sm"
            onClick={() =>
              update((prev) => ({
                ...prev,
                draft: { ...prev.draft, [route]: previous },
                saved: { ...prev.saved, [route]: previous },
                previous: { ...prev.previous, [route]: saved },
              }))
            }
          >
            换回上一版
          </button>
        )}
        <button type="button" className="ibtn sm" onClick={() => replace(defaults[route])}>
          {route === 'W2' ? '恢复街道算例' : '复位试调'}
        </button>
        {route === 'W1' && (
          <button type="button" className="ibtn sm" onClick={openEdge}>
            最差点送至 S6
          </button>
        )}
        {workshop ? (
          <button type="button" className="ibtn sm" onClick={() => scrollToChapterTarget(labs[route])}>
            返回 {labs[route].slice(-2).toUpperCase()} 调整
          </button>
        ) : (
          <button type="button" className="ibtn sm" data-leave-lab onClick={() => openRoute(route)}>
            去 9.7 验收
          </button>
        )}
      </div>
    </div>
  );
}
