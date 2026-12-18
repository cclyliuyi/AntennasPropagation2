import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useState,
  type Dispatch,
  type ReactNode,
  type SetStateAction,
} from 'react';
import { marginAtExceedance } from '../../kernel/propAtmo';
import {
  adoptLink,
  decodeBook,
  defaults,
  designKey,
  downlink,
  groundBudget,
  ids,
  titles,
  updateLink,
  type CaseId,
  type DesignBook,
  type LinkDesign,
} from './designModel';
import './design.css';

type Scope = 'all' | 'sat' | CaseId;
const Context = createContext<{
  book: DesignBook;
  setBook: Dispatch<SetStateAction<DesignBook>>;
  offline: boolean;
} | null>(null);
export function DesignProvider({ children }: { children: ReactNode }) {
  const [book, setBook] = useState(() => {
    try {
      return decodeBook(localStorage.getItem(designKey));
    } catch {
      return decodeBook();
    }
  });
  const [offline, setOffline] = useState(false);
  useEffect(() => {
    try {
      localStorage.setItem(designKey, JSON.stringify(book));
    } catch {
      setOffline(true);
    }
  }, [book]);
  const value = useMemo(() => ({ book, setBook, offline }), [book, offline]);
  return <Context.Provider value={value}>{children}</Context.Provider>;
}

export function useDesign(scope: Scope = 'all') {
  const context = useContext(Context);
  if (!context) throw new Error('第十章共享设计缺少 DesignProvider');
  const { book, setBook, offline } = context;
  const id = scope === 'all' ? book.active : scope === 'sat' ? book.sat : scope;
  const edit = (changes: Partial<LinkDesign>) => setBook((b) => updateLink(b, id, changes));
  const select = (target: CaseId) =>
    setBook((b) => ({ ...b, active: target, sat: target === 'W3' ? b.sat : target }));
  return {
    id,
    d: book.draft[id],
    edit,
    select,
    offline,
    saved: book.saved[id],
    previous: book.previous[id],
    adopt: () => setBook((b) => adoptLink(b, id)),
    reset: () => edit(defaults[id]),
  };
}
function summary(id: CaseId, d: LinkDesign) {
  if (id === 'W3')
    return (
      d.fGhz + ' GHz · ' + d.pathKm + ' km · 同强度全程降雨 ' + groundBudget(d).rainDb.toFixed(2) + ' dB'
    );
  const req = marginAtExceedance(d, 100 - d.targetAvailPct);
  return (
    d.fGhz +
    ' GHz · ' +
    d.elDeg +
    '° · 雨强 ' +
    d.r001 +
    ' mm/h · ' +
    (id === 'W2' ? d.dishM + ' m' : d.g0Dbi + ' dBi') +
    ' · 晴空下行余量 ' +
    downlink(d, 'none').marginDb.toFixed(2) +
    ' dB · ' +
    Number(d.targetAvailPct.toFixed(5)) +
    '% ' +
    (d.direction === 'downlink' ? '下行' : '上行') +
    '需留 ' +
    req.totalMarginDb.toFixed(2) +
    ' dB'
  );
}
export function DesignBar({
  scope = 'all',
  hideSelector = false,
  hideReset = false,
}: {
  scope?: Scope;
  hideSelector?: boolean;
  hideReset?: boolean;
}) {
  const { id, d, saved, previous, edit, select, reset, adopt, offline } = useDesign(scope);
  const [compare, setCompare] = useState(false);
  const options = scope === 'all' ? ids : scope === 'sat' ? ids.filter((k) => k !== 'W3') : [scope];
  const unchanged = saved && JSON.stringify(d) === JSON.stringify(saved);
  return (
    <div className="atm-design" data-case={id}>
      <div className="atm-row">
        {options.length > 1 && !hideSelector ? (
          <label>
            共享设计{' '}
            <select aria-label="共享设计" value={id} onChange={(e) => select(e.target.value as CaseId)}>
              {options.map((k) => (
                <option value={k} key={k}>
                  {k} · {titles[k]}
                </option>
              ))}
            </select>
          </label>
        ) : (
          <strong>
            共享设计 · {id} {titles[id]}
          </strong>
        )}
        <span className="atm-stat">
          {d.fGhz} GHz · {d.pol} 极化 · {id === 'W3' ? d.pathKm + ' km' : d.elDeg + '°'}
        </span>
        <button className="ibtn sm" type="button" disabled={unchanged} onClick={adopt}>
          {unchanged ? '已保留' : '保留本方案'}
        </button>
        {saved && (
          <button
            className="ibtn sm"
            type="button"
            aria-expanded={compare}
            onClick={() => setCompare((v) => !v)}
          >
            {compare ? '收起对照' : '对照 / 取回'}
          </button>
        )}
        {!hideReset && (
          <button className="ibtn sm" type="button" onClick={reset}>
            恢复 {id} 初值
          </button>
        )}
      </div>
      {offline && <div>浏览器不能写入本地存储，本次修改仅在当前页面保留。</div>}
      {compare && saved && (
        <div className="atm-compare">
          <div>
            <strong>当前</strong>　{summary(id, d)}
          </div>
          {(
            [
              ['已保留', saved],
              ['上一版', previous],
            ] as const
          ).map(
            ([name, val]) =>
              val && (
                <div key={name}>
                  <strong>{name}</strong>　{summary(id, val)}{' '}
                  <button type="button" className="ibtn sm" onClick={() => edit(val)}>
                    取回{name}
                  </button>
                </div>
              ),
          )}
        </div>
      )}
      {id !== 'W3' && d.fGhz > 55 && (
        <div className="atm-warn">高频探索值。此处的星地雨衰统计已超出常用频率范围，勿据此承诺年可用度。</div>
      )}
    </div>
  );
}
