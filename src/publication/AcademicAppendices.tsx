import { useMemo, useState } from 'react';
import { ArrowRight, Search } from 'lucide-react';
import type { ActiveChapter, BookVolumeId } from '../data/bookCatalog.ts';
import {
  APPENDIX_D_REFERENCES,
  APPENDIX_E_GLOSSARY,
  type ReferenceItem,
} from '../data/academicAppendixData.ts';
import { Formula } from '../components/Formula.tsx';

interface AcademicAppendicesProps {
  onSelectChapter: (ch: ActiveChapter, sectionNum?: string) => void;
}

const REF_CAT_LABELS: Record<'all' | ReferenceItem['category'], string> = {
  all: '全部文献与标准',
  monograph: '经典教材与专著',
  standard: '国际与国家标准',
  paper: '里程碑原始论文',
};

export function AcademicAppendices({ onSelectChapter }: AcademicAppendicesProps) {
  const [refCat, setRefCat] = useState<'all' | ReferenceItem['category']>('all');
  const [glossaryQuery, setGlossaryQuery] = useState('');
  const [glossaryVol, setGlossaryVol] = useState<'all' | BookVolumeId>('all');

  const visibleRefs = useMemo(
    () =>
      refCat === 'all'
        ? APPENDIX_D_REFERENCES
        : APPENDIX_D_REFERENCES.filter((r) => r.category === refCat),
    [refCat],
  );

  const visibleGlossary = useMemo(() => {
    const q = glossaryQuery.trim().toLowerCase();
    return APPENDIX_E_GLOSSARY.filter((entry) => {
      if (glossaryVol !== 'all' && entry.volume !== glossaryVol) return false;
      if (!q) return true;
      const hay = [
        entry.zh,
        entry.en,
        entry.abbr ?? '',
        entry.definition,
        entry.section,
        `第${entry.chapter}章`,
      ]
        .join(' ')
        .toLowerCase();
      return hay.includes(q);
    });
  }, [glossaryQuery, glossaryVol]);

  return (
    <>
      {/* Appendix D: GB/T 7714 References & Standards */}
      <div id="appendix-d" className="pub-appendix-block pub-appendix-gb">
        <div className="pub-appendix-head-row">
          <div>
            <h3>附录 D · 权威参考文献与国际/国家标准对照表（GB/T 7714—2015）</h3>
            <p className="pub-appendix-note">
              按国家标准《信息与文献 参考文献著录规则》编排，涵盖经典教材、IEEE / ITU-R / 3GPP / 国标工程建议书与学科里程碑原始论文（共{' '}
              <span className="num">{APPENDIX_D_REFERENCES.length}</span> 条）。
            </p>
          </div>
          <div className="pub-seg" role="tablist" aria-label="按参考文献类型筛选">
            {(['all', 'monograph', 'standard', 'paper'] as const).map((cat) => (
              <button
                key={cat}
                type="button"
                role="tab"
                aria-selected={refCat === cat}
                className={refCat === cat ? 'on' : ''}
                onClick={() => setRefCat(cat)}
              >
                {REF_CAT_LABELS[cat]}
              </button>
            ))}
          </div>
        </div>

        <ol className="pub-ref-list">
          {visibleRefs.map((ref, idx) => (
            <li key={ref.id} className="pub-ref-item">
              <span className="pub-ref-idx num">[{idx + 1}]</span>
              <div className="pub-ref-body">
                <p className="pub-ref-citation">{ref.citation}</p>
                <div className="pub-ref-meta">
                  <span className="pub-ref-note">{ref.note}</span>
                  <span className="pub-ref-chs">
                    对应章节：
                    {ref.chapters.map((chId) => (
                      <button
                        key={chId}
                        type="button"
                        className="pub-ref-ch-btn"
                        onClick={() => onSelectChapter(chId)}
                      >
                        第 {chId} 章
                      </button>
                    ))}
                  </span>
                </div>
              </div>
            </li>
          ))}
        </ol>
      </div>

      {/* Appendix E: Standardized CN-EN Glossary */}
      <div id="appendix-e" className="pub-appendix-block pub-appendix-gb">
        <div className="pub-appendix-head-row">
          <div>
            <h3>附录 E · 规范中英文术语与缩略语速查表</h3>
            <p className="pub-appendix-note">
              遵循全国科学技术名词审定委员会规范译名，收录全书 12 章核心术语与缩略语{' '}
              <span className="num">{APPENDIX_E_GLOSSARY.length}</span> 条，支持中英文及缩略语即时过滤。
            </p>
          </div>
          <div className="pub-seg" role="tablist" aria-label="按篇幅筛选术语表">
            <button
              type="button"
              role="tab"
              aria-selected={glossaryVol === 'all'}
              className={glossaryVol === 'all' ? 'on' : ''}
              onClick={() => setGlossaryVol('all')}
            >
              全部术语
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={glossaryVol === 'antenna'}
              className={glossaryVol === 'antenna' ? 'on' : ''}
              onClick={() => setGlossaryVol('antenna')}
            >
              上篇 · 天线篇
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={glossaryVol === 'propagation'}
              className={glossaryVol === 'propagation' ? 'on' : ''}
              onClick={() => setGlossaryVol('propagation')}
            >
              下篇 · 传播篇
            </button>
          </div>
        </div>

        <div className="pub-glossary-toolbar">
          <div className="pub-index-search-wrap">
            <Search size={15} className="pub-search-icon" />
            <input
              type="text"
              value={glossaryQuery}
              onChange={(e) => setGlossaryQuery(e.target.value)}
              placeholder="检索中文术语、英文全称或缩略语（如：HPBW、VSWR、Ruze、MUF、TEC、RIS）…"
              className="pub-index-input"
              aria-label="检索规范中英文术语表"
            />
          </div>
          <span className="pub-glossary-count num">
            匹配 {visibleGlossary.length} / {APPENDIX_E_GLOSSARY.length} 条
          </span>
        </div>

        <div className="pub-table-wrap">
          <table className="pub-table pub-glossary-table">
            <thead>
              <tr>
                <th>规范中文术语</th>
                <th>英文与缩略语</th>
                <th>标准符号</th>
                <th>简明物理释义</th>
                <th>所在章节</th>
              </tr>
            </thead>
            <tbody>
              {visibleGlossary.map((entry) => (
                <tr key={entry.id}>
                  <td>
                    <strong>{entry.zh}</strong>
                  </td>
                  <td>
                    {entry.abbr ? <strong className="num">{entry.abbr} · </strong> : null}
                    <span>{entry.en}</span>
                  </td>
                  <td>
                    {entry.symbolTex ? <Formula tex={entry.symbolTex} /> : <span className="pub-muted">—</span>}
                  </td>
                  <td className="pub-table-note">{entry.definition}</td>
                  <td>
                    <button
                      type="button"
                      className="pub-ref-ch-btn"
                      onClick={() => onSelectChapter(entry.chapter, entry.section)}
                    >
                      §{entry.section}
                      <ArrowRight size={11} />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </>
  );
}
