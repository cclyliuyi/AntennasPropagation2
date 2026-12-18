import { createContext, useContext, useEffect, useMemo, useReducer, type ReactNode } from 'react';
import { MapPin, Bookmark, ArrowLeftRight, RotateCcw } from 'lucide-react';
import { fieldAt, streetPreset, wavelengthM, type Street } from './channel.ts';
import { STREET_KEY, reduceStreet, restoreStreet, type Snapshot } from './storage.ts';

type Mode = Parameters<typeof streetPreset>[0];
type Control = Snapshot & {
  update: (patch: Partial<Street>) => void;
  change: (s: Street) => void;
  preset: (mode: Mode) => void;
  save: () => void;
  swap: () => void;
  reset: () => void;
  forget: () => void;
};
const Context = createContext<Control | null>(null);
function load() {
  try {
    return restoreStreet(localStorage.getItem(STREET_KEY));
  } catch {
    return restoreStreet();
  }
}

export function StreetProvider({ children }: { children: ReactNode }) {
  const [state, dispatch] = useReducer(reduceStreet, undefined, load);
  const actions = useMemo(
    () => ({
      update: (patch: Partial<Street>) => dispatch({ type: 'update', patch }),
      change: (street: Street) => dispatch({ type: 'change', street }),
      preset: (mode: Mode) => dispatch({ type: 'preset', mode }),
      save: () => dispatch({ type: 'save' }),
      swap: () => dispatch({ type: 'swap' }),
      reset: () => dispatch({ type: 'reset' }),
      forget: () => dispatch({ type: 'forget' }),
    }),
    [],
  );
  const value = useMemo(() => ({ ...state, ...actions }), [state, actions]);
  useEffect(() => {
    const write = () => {
      try {
        localStorage.setItem(STREET_KEY, JSON.stringify(state));
      } catch {
        /* Offline private tabs may prohibit storage. */
      }
    };
    const timer = window.setTimeout(write, 120);
    window.addEventListener('pagehide', write);
    return () => {
      clearTimeout(timer);
      window.removeEventListener('pagehide', write);
    };
  }, [state]);
  return <Context.Provider value={value}>{children}</Context.Provider>;
}
export function useStreet() {
  const ctx = useContext(Context);
  if (!ctx) throw new Error('StreetProvider missing');
  return ctx;
}

export function dbLabel(power: number) {
  return power > 0 ? (10 * Math.log10(power)).toFixed(2) + ' dB' : '−∞ dB';
}
const modes: [Mode, string][] = [
  ['one', '一路'],
  ['two', '相向两路'],
  ['three', '加入侧路'],
  ['scatter', '16 路散射'],
  ['los', '散射加直射'],
  ['echo', '双径 · 1 μs'],
];
function Summary({ s }: { s: Street }) {
  return (
    <span>
      {s.rays.length} 路 · {+s.freqGhz.toFixed(3)} GHz · {+s.speedKmh.toFixed(1)} km/h　位置{' '}
      {(s.xM * 100).toFixed(2)} cm　频偏 {+s.offsetMHz.toFixed(4)} MHz　
      <strong>{dbLabel(fieldAt(s).power)}</strong>
    </span>
  );
}
export function StreetStrip({ id }: { id: string }) {
  const { street: s, saved, preset, update, save, swap, forget, reset } = useStreet();
  const wave = wavelengthM(s);
  const maxOffset = Math.max(1, s.bandwidthMHz / 2, Math.abs(s.offsetMHz));
  return (
    <div className="st12-strip" data-strip={id} data-no-math="true">
      <div className="st12-row">
        <span className="st12-place">
          <MapPin size={15} /> 同一街段
        </span>
        <Summary s={s} />
        <button type="button" onClick={save} title="将当前设计存作全章对照">
          <Bookmark size={14} />
          {saved ? '更新对照' : '存作对照'}
        </button>
        {saved && (
          <button type="button" onClick={swap}>
            <ArrowLeftRight size={14} />
            交换
          </button>
        )}
      </div>
      {saved && (
        <div className="st12-row st12-saved">
          <span>对照街段</span>
          <Summary s={saved} />
          <button type="button" onClick={forget}>移除对照</button>
        </div>
      )}
      <details>
        <summary>切换多径与移动探针</summary>
        {id === 'S1' && <small>拖动“沿街位移”选测点，点上方“存作对照”。已有对照时，“更新对照”会替换它。</small>}
        <div className="st12-row">
          {modes.map(([mode, name]) => (
            <button type="button" key={mode} onClick={() => preset(mode)}>
              {name}
            </button>
          ))}
          <button type="button" onClick={reset}>
            <RotateCcw size={14} />
            全章初始值
          </button>
        </div>
        <div className="st12-grid">
          <label>
            沿街位移　{(s.xM / wave).toFixed(3)} λ
            <input
              type="range"
              aria-label="共享沿街位移"
              min={Math.min(0, s.xM)}
              max={Math.max(16 * wave, s.xM)}
              step="any"
              value={s.xM}
              onChange={(e) => update({ xM: +e.target.value })}
            />
          </label>
          <label>
            频偏　{+s.offsetMHz.toFixed(4)} MHz
            <input
              type="range"
              aria-label="共享频偏"
              min={-maxOffset}
              max={maxOffset}
              step="any"
              value={s.offsetMHz}
              onChange={(e) => update({ offsetMHz: +e.target.value })}
            />
          </label>
        </div>
        <div className="st12-row">
          <button type="button" onClick={() => update({ xM: 0, offsetMHz: 0 })}>
            回到原点和中心频率
          </button>
        </div>
        <small>
          功率以各径单独功率之和为 0
          dB。切换多径会将两个探针归零，首次切换会暂存原设计。点“交换”可来回比对。此处的相对读数与整条链路的绝对功率分开计算。
        </small>
      </details>
    </div>
  );
}
