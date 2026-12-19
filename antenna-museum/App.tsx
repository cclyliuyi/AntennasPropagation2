import React, { useMemo, useState } from 'react';
import './museum.css';
import { ArrowLeft, RotateCcw, Search, SlidersHorizontal } from 'lucide-react';
import {
  ANTENNA_CATEGORIES,
  CROSS_TAG_GROUPS,
  SPECIMENS,
  type AntennaSpecimen,
  type CategoryId,
} from './data/catalog';
import { countSpecimensByTag, filterSpecimens } from './utils/physics';
import { RoadmapDrawer } from './components/RoadmapDrawer';
import { SpecimenCard } from './components/SpecimenCard';
import { SpecimenModal } from './components/SpecimenModal';

export const App: React.FC<{ onHome?: () => void }> = ({ onHome }) => {
  const [selectedCategory, setSelectedCategory] = useState<CategoryId | 'all'>('all');
  const [activeTags, setActiveTags] = useState<string[]>([]);
  const [query, setQuery] = useState('');
  const [selectedSpecimenId, setSelectedSpecimenId] = useState<string | null>(null);
  const [showRoadmap, setShowRoadmap] = useState(false);
  const [showTagDrawer, setShowTagDrawer] = useState(false);

  const categoryNameMap = useMemo(() => {
    const map: Record<string, string> = {};
    for (const c of ANTENNA_CATEGORIES) {
      map[c.id] = `${c.code} ${c.nameZh}`;
    }
    return map;
  }, []);

  const categoryCounts = useMemo(() => {
    const counts: Record<string, number> = { all: SPECIMENS.length };
    for (const s of SPECIMENS) {
      counts[s.categoryId] = (counts[s.categoryId] ?? 0) + 1;
    }
    return counts;
  }, []);

  const tagCounts = useMemo(() => countSpecimensByTag(SPECIMENS), []);

  const filteredSpecimens = useMemo(
    () =>
      filterSpecimens(SPECIMENS, {
        categoryId: selectedCategory,
        activeTags,
        query,
      }),
    [selectedCategory, activeTags, query]
  );

  const selectedIndex = useMemo(
    () =>
      selectedSpecimenId
        ? filteredSpecimens.findIndex((s) => s.id === selectedSpecimenId)
        : -1,
    [filteredSpecimens, selectedSpecimenId]
  );

  const activeSpecimen: AntennaSpecimen | null = useMemo(() => {
    if (!selectedSpecimenId) return null;
    if (selectedIndex >= 0) return filteredSpecimens[selectedIndex];
    return SPECIMENS.find((s) => s.id === selectedSpecimenId) ?? null;
  }, [selectedSpecimenId, selectedIndex, filteredSpecimens]);

  const toggleTag = (tag: string) => {
    setActiveTags((prev) =>
      prev.includes(tag) ? prev.filter((t) => t !== tag) : [...prev, tag]
    );
  };

  const resetAllFilters = () => {
    setSelectedCategory('all');
    setActiveTags([]);
    setQuery('');
  };

  const hasFilters = selectedCategory !== 'all' || activeTags.length > 0 || query.trim().length > 0;

  const handlePrev = () => {
    if (filteredSpecimens.length <= 1 || selectedIndex < 0) return;
    const prevIdx = (selectedIndex - 1 + filteredSpecimens.length) % filteredSpecimens.length;
    setSelectedSpecimenId(filteredSpecimens[prevIdx].id);
  };

  const handleNext = () => {
    if (filteredSpecimens.length <= 1 || selectedIndex < 0) return;
    const nextIdx = (selectedIndex + 1) % filteredSpecimens.length;
    setSelectedSpecimenId(filteredSpecimens[nextIdx].id);
  };

  const handleSelectTagFromModal = (tag: string) => {
    setSelectedCategory('all');
    setActiveTags([tag]);
    setQuery('');
  };

  return (
    <div id="antenna-museum" className="antenna-museum-root min-h-screen bg-white text-slate-900">
      <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur-sm">
        <div className="mx-auto flex h-16 max-w-[1380px] items-center justify-between gap-2 px-4 sm:px-6">
          <a href={onHome ? '#book' : '../#book'}
            onClick={event => {
              if (!onHome || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
              event.preventDefault();
              onHome();
            }}
            className="inline-flex items-center gap-1.5 text-sm font-medium text-teal-900 hover:text-amber-800 whitespace-nowrap shrink-0">
            <ArrowLeft size={16}/>返回教材
          </a>
          <nav className="flex items-center gap-4 sm:gap-5 text-sm text-slate-600">
            <button type="button" className="hidden cursor-pointer hover:text-teal-800 sm:block whitespace-nowrap"
              onClick={() => document.getElementById('collection')?.scrollIntoView()}>馆藏标本</button>
            <button type="button" className="hidden cursor-pointer hover:text-teal-800 sm:block whitespace-nowrap"
              onClick={() => { setShowTagDrawer(true); document.getElementById('filters')?.scrollIntoView(); }}>多维筛选</button>
            <button type="button" onClick={() => setShowRoadmap(true)}
              className="cursor-pointer rounded bg-teal-950 px-4 py-2 text-xs font-medium text-white hover:bg-teal-800 whitespace-nowrap shrink-0">
              馆藏名录
            </button>
          </nav>
        </div>
      </header>

      <main className="mx-auto max-w-[1380px] px-4 pb-20 sm:px-6">
        <section className="border-b border-slate-200 pt-7 pb-6">
          <p className="font-mono text-[11px] tracking-widest text-teal-800">ANTENNA MUSEUM · 10 类 / {SPECIMENS.length} 款</p>
          <h1 className="mt-1.5 text-3xl font-semibold tracking-tight text-slate-950 md:text-[34px]">天线博物馆</h1>
          <p className="mt-2 text-sm leading-relaxed text-slate-600">
            点击标本，对照结构与方向图。红点标出绘图原点，波束形状为教学示意，增益和波束宽度请参阅各款说明。
          </p>
        </section>

        {/* Cross-Cutting Filter Console */}
        <section id="filters" className="scroll-mt-16 border-b border-slate-200/80 py-4 space-y-3.5">
          {/* Top row: Search + Category Tabs + Tag Toggle */}
          <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
            <div className="relative w-full lg:max-w-sm">
              <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="检索天线名称、频段、极化、雷达或平台…"
                className="w-full border border-slate-200 bg-white py-1.5 pr-3 pl-9 text-sm text-slate-900 placeholder:text-slate-400 focus:border-teal-800 focus:outline-none"
                aria-label="检索天线标本"
              />
            </div>

            <div className="flex flex-wrap items-center gap-3 self-start lg:self-auto">
              <button
                type="button"
                onClick={() => setShowTagDrawer((v) => !v)}
                className="inline-flex items-center gap-1.5 border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:border-slate-400 transition-colors cursor-pointer whitespace-nowrap"
              >
                <SlidersHorizontal className="h-3.5 w-3.5" />
                {showTagDrawer ? '收起标签' : '按标签筛选'}
              </button>

              {hasFilters && (
                <button
                  type="button"
                  onClick={resetAllFilters}
                  className="inline-flex items-center gap-1 border border-teal-800/30 bg-teal-50/60 px-3 py-1.5 text-xs font-medium text-teal-900 hover:bg-teal-50 transition-colors cursor-pointer whitespace-nowrap"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  重置筛选
                </button>
              )}

              <span className="font-mono text-xs text-slate-500 tabular-nums whitespace-nowrap">
                显示 {filteredSpecimens.length} / {SPECIMENS.length}
              </span>
            </div>
          </div>

          <select className="block w-full rounded border border-slate-200 bg-white px-2 py-2 text-sm sm:hidden"
            aria-label="按类别查看馆藏" value={selectedCategory}
            onChange={event => setSelectedCategory(event.target.value as CategoryId | 'all')}>
            <option value="all">全部馆藏 ({SPECIMENS.length})</option>
            {ANTENNA_CATEGORIES.map(cat => (
              <option key={cat.id} value={cat.id}>{cat.code} {cat.nameZh} ({categoryCounts[cat.id]})</option>
            ))}
          </select>
          {/* 10 Major Category Selector */}
          <div className="hidden flex-wrap items-center gap-x-1 gap-y-1 border-t border-slate-100 pt-3 sm:flex">
            <button
              type="button"
              onClick={() => setSelectedCategory('all')}
              className={`px-2.5 py-1 text-xs transition-colors cursor-pointer whitespace-nowrap ${
                selectedCategory === 'all'
                  ? 'bg-slate-900 text-white font-medium'
                  : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
              }`}
            >
              全部馆藏 ({SPECIMENS.length})
            </button>

            {ANTENNA_CATEGORIES.map((cat) => {
              const live = categoryCounts[cat.id] ?? 0;
              const isSelected = selectedCategory === cat.id;
              return (
                <button
                  key={cat.id}
                  type="button"
                  disabled={live === 0}
                  onClick={() => setSelectedCategory(cat.id)}
                  className={`px-2.5 py-1 text-xs transition-colors whitespace-nowrap ${
                    isSelected
                      ? 'bg-slate-900 text-white font-medium cursor-pointer'
                      : live > 0
                        ? 'text-slate-600 hover:bg-slate-100 hover:text-slate-900 cursor-pointer'
                        : 'text-slate-300 cursor-not-allowed'
                  }`}
                  title={live > 0 ? cat.summary : `${cat.nameZh}（即将扩充，见 100 款总谱）`}
                >
                  <span className="mr-1 font-mono text-[10.5px] opacity-70">{cat.code}</span>
                  {cat.nameZh}
                  {live > 0 ? ` (${live})` : ''}
                </button>
              );
            })}
          </div>

          {/* 5-Dimension Cross-Category Tag Matrix (Compact 2-column desktop layout) */}
          {showTagDrawer && (
            <div className="grid grid-cols-1 gap-x-8 gap-y-2 border-t border-slate-100 pt-3 lg:grid-cols-2">
              {CROSS_TAG_GROUPS.map((group) => (
                <div key={group.id} className="flex flex-wrap items-center gap-1.5">
                  <span className="w-11 shrink-0 text-[11px] font-medium text-slate-400">
                    {group.label}
                  </span>
                  {group.tags.map((tag) => {
                    const count = tagCounts[tag] ?? 0;
                    const active = activeTags.includes(tag);
                    return (
                      <button
                        key={tag}
                        type="button"
                        disabled={count === 0 && !active}
                        onClick={() => toggleTag(tag)}
                        className={`border px-2 py-0.5 text-[11.5px] transition-colors whitespace-nowrap ${
                          active
                            ? 'border-teal-800 bg-teal-800 text-white font-medium cursor-pointer'
                            : count > 0
                              ? 'border-slate-200 bg-white text-slate-700 hover:border-slate-400 hover:text-slate-950 cursor-pointer'
                              : 'border-slate-100 bg-slate-50/50 text-slate-300 cursor-not-allowed'
                        }`}
                      >
                        {tag}
                        {count > 0 && (
                          <span
                            className={`ml-1 font-mono text-[10px] ${
                              active ? 'text-teal-100' : 'text-slate-400'
                            }`}
                          >
                            {count}
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
              ))}
            </div>
          )}
        </section>

        {/* Specimen Gallery Grid */}
        <section id="collection" className="scroll-mt-16 pt-6">
          {filteredSpecimens.length === 0 ? (
            <div className="border border-slate-200 bg-slate-50/40 px-6 py-16 text-center">
              <p className="text-sm text-slate-600">
                当前组合筛选条件下暂无匹配的已上线标本。
              </p>
              <button
                type="button"
                onClick={resetAllFilters}
                className="mt-4 border border-slate-900 bg-slate-900 px-4 py-2 text-xs font-medium text-white hover:bg-teal-900 transition-colors cursor-pointer"
              >
                清除条件，查看全部 {SPECIMENS.length} 款已上线标本
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-6 md:grid-cols-2 xl:grid-cols-3">
              {filteredSpecimens.map((specimen) => (
                <SpecimenCard
                  key={specimen.id}
                  specimen={specimen}
                  categoryLabel={categoryNameMap[specimen.categoryId] ?? specimen.categoryId}
                  onSelect={(s) => setSelectedSpecimenId(s.id)}
                />
              ))}
            </div>
          )}
        </section>
      </main>

      {activeSpecimen && (
        <SpecimenModal
          specimen={activeSpecimen}
          categoryLabel={categoryNameMap[activeSpecimen.categoryId] ?? activeSpecimen.categoryId}
          onClose={() => setSelectedSpecimenId(null)}
          onPrev={handlePrev}
          onNext={handleNext}
          hasMultiple={filteredSpecimens.length > 1 && selectedIndex >= 0}
          onSelectTag={handleSelectTagFromModal}
        />
      )}

      {showRoadmap && (
        <RoadmapDrawer
          onClose={() => setShowRoadmap(false)}
          onOpenSpecimenById={(id) => setSelectedSpecimenId(id)}
        />
      )}
    </div>
  );
};
