import { ArrowLeftRight, Pin } from 'lucide-react';
import type { Entry } from './record.ts';
import { compareReadings } from './readingTable.ts';

export function ReadingComparison({ id, position, entry, onKeep, onExchange, onReturn, onClear }: {
  id: string;
  position: number;
  entry: Entry;
  onKeep: () => void;
  onExchange: () => void;
  onReturn: () => void;
  onClear: () => void;
}) {
  const current = { position, observation: entry.observation };
  const comparison = entry.comparison && compareReadings(id, entry.comparison, current);
  const canCompare = comparison && (comparison.changed.length > 0 || comparison.views.length > 0);
  return <div className="iq-evidence" role="region" aria-label="图解读数对照">
    {comparison && <>
      <table aria-label="两次实验的条件和读数">
        <thead><tr><th scope="col">图解对照</th><th scope="col">保留的读数</th><th scope="col">当前读数</th></tr></thead>
        {[comparison.conditions, comparison.result].map((group, i) =>
          <tbody key={i}>
            {group.map(row => <tr key={row.label} data-changed={row.changed}>
              <th scope="row">{row.label}</th><td>{row.before}</td><td>{row.after}</td>
            </tr>)}
          </tbody>)}
      </table>
      <small>{comparison.key}</small>
      <span>{!canCompare ? '两次条件相同。回图上改一个条件，再来比较。' :
        !comparison.changed.length ? '只改变了查看方式，物理条件相同。再试着改变一个物理量。' :
        comparison.changed.length === 1 ? '只改了' + comparison.changed[0] + '。' +
          (comparison.views.length ? comparison.views.join('、') + '只影响看图方式。' : '') + '哪些读数跟着变了？' :
          '改变了' + comparison.changed.join('、') + '。只改其中一项，结果会怎样？'}</span>
    </>}
    <div className="iq-evidence-actions">
      {!comparison && <button type="button" className="iq-util-btn" onClick={onKeep}>
        <Pin size={14}/>保留当前读数
      </button>}
      {comparison && (canCompare ?
        <button type="button" className="iq-util-btn" onClick={onExchange}>
          <ArrowLeftRight size={14}/>交换两组条件
        </button> :
        <button type="button" className="iq-util-btn" onClick={onReturn}>回图上改一个条件</button>)}
      {canCompare && <button type="button" className="iq-util-btn" onClick={onKeep}>改用当前读数作参照</button>}
      {comparison && <button type="button" className="iq-util-btn" onClick={onClear}>取消对照</button>}
    </div>
    <small>{comparison ? '两次读数会随笔记保存，导出或复制给 AI 时会一起带上。'
      : '想比较前后变化，可以先保留这一组条件，再回到图上试一次。'}</small>
  </div>;
}
