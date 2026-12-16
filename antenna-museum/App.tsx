import React, { useMemo, useState } from 'react';
import { RotateCcw, Search, SlidersHorizontal } from 'lucide-react';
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

export const App: React.FC = () => {
  const [selectedCategory, setSelectedCategory] = useState<CategoryId | 'all'>('all');
  const [activeTags, setActiveTags] = useState<string[]>([]);
  const [query, setQuery] = useState('');
  const [selectedSpecimenId, setSelectedSpecimenId] = useState<string | null>(null);
  const [showRoadmap, setShowRoadmap] = useState(false);
  const [showTagDrawer, setShowTagDrawer] = useState(true);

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
    <div className="min-h-screen bg-white text-slate-900">
      {/* Strict 3-zone Top Bar Contract */}
      <header className="sticky top-0 z-30 border-b border-slate-200/90 bg-white/95 backdrop-blur-sm">
        <div className="mx-auto flex h-16 max-w-[1380px] items-center justify-between gap-8 px-6">
          {/* Zone 1: Single-element brand mark */}
          <a
            href="#top"
            className="text-[17px] font-semibold tracking-tight text-slate-900 whitespace-nowrap shrink-0"
          >
            天线鉴赏库
          </a>

          {/* Zone 2: Concise single-line navigation links */}
          <nav className="hidden md:flex items-center gap-7 text-sm text-slate-600">
            <a
              href="#collection"
              className="hover:text-slate-900 transition-colors whitespace-nowrap shrink-0"
            >
              馆藏标本
            </a>
            <a
              href="#filters"
              className="hover:text-slate-900 transition-colors whitespace-nowrap shrink-0"
            >
              多维筛选
            </a>
            <button
              type="button"
              onClick={() => setShowRoadmap(true)}
              className="hover:text-slate-900 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              百款名录
            </button>
          </nav>

          {/* Zone 3: 1 primary action */}
          <div className="flex items-center shrink-0">
            <button
              type="button"
              onClick={() => setShowRoadmap(true)}
              className="border border-slate-900 bg-slate-900 px-4 py-1.5 text-xs font-medium text-white hover:bg-teal-900 hover:border-teal-900 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              100 款总谱
            </button>
          </div>
        </div>
      </header>

      <main id="top" className="mx-auto max-w-[1380px] px-6 pb-20">
        {/* Serene Monograph Opening */}
        <section className="border-b border-slate-200/80 pt-7 pb-6">
          <div className="grid grid-cols-1 gap-5 lg:grid-cols-12 lg:items-end">
            <div className="lg:col-span-8">
              <p className="font-mono text-[11px] tracking-widest text-teal-800 uppercase">
                ANTENNA CONNOISSEURSHIP ARCHIVE · VOL. 01
              </p>
              <h1 className="mt-1.5 text-2xl font-semibold tracking-tight text-slate-950 md:text-[34px] md:leading-[1.18]">
                天线工程实物与辐射机理鉴赏库
              </h1>
              <p className="mt-2 max-w-2xl text-[14px] leading-relaxed text-slate-600">
                纯白摄影棚独立呈现每一副经典与前沿天线的真实物理结构。鼠标悬停即在天线真实相位中心叠加立体半透明辐射方向图，点击卡片展开完整电磁参数、极化特性与搭载平台档案。
              </p>
            </div>

            <div className="lg:col-span-4 flex flex-wrap gap-x-8 gap-y-2 border-t border-slate-100 pt-3 lg:border-t-0 lg:pt-0 lg:justify-end">
              <div>
                <div className="font-mono text-xl font-semibold text-slate-950 tabular-nums">
                  {SPECIMENS.length} <span className="text-xs font-normal text-slate-400">/ 100</span>
                </div>
                <div className="text-[11.5px] text-slate-500">已上线高精度实物渲染</div>
              </div>
              <div>
                <div className="font-mono text-xl font-semibold text-slate-950 tabular-nums">
                  10 / 10
                </div>
                <div className="text-[11.5px] text-slate-500">全部大门类已覆盖</div>
              </div>
              <div>
                <div className="font-mono text-xl font-semibold text-slate-950 tabular-nums">
                  VLF–THz
                </div>
                <div className="text-[11.5px] text-slate-500">14 kHz 至 1 THz 跨度</div>
              </div>
            </div>
          </div>
        </section>

        {/* Cross-Cutting Filter Console */}
        <section id="filters" className="border-b border-slate-200/80 py-4 space-y-3.5">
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

            <div className="flex items-center gap-3 self-start lg:self-auto">
              <button
                type="button"
                onClick={() => setShowTagDrawer((v) => !v)}
                className="inline-flex items-center gap-1.5 border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:border-slate-400 transition-colors cursor-pointer whitespace-nowrap"
              >
                <SlidersHorizontal className="h-3.5 w-3.5" />
                {showTagDrawer ? '收起跨类标签筛选' : '展开跨类标签筛选'}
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

          {/* 10 Major Category Selector */}
          <div className="flex flex-wrap items-center gap-x-1 gap-y-1 border-t border-slate-100 pt-3">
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
        <section id="collection" className="pt-6">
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

      {/* Quiet Editorial Footer */}
      <footer className="border-t border-slate-200/80 bg-white py-8">
        <div className="mx-auto flex max-w-[1380px] flex-col gap-2 px-6 text-xs text-slate-500 sm:flex-row sm:items-center sm:justify-between">
          <div>
            天线鉴赏库 · 独立静态藏品工程目录（<span className="font-mono">antenna-museum/</span>）
          </div>
          <div>
            按 10 大门类 × 10 款架构规划，支持跨类多标签检索与纯白棚拍图/方向图瞬时切换
          </div>
        </div>
      </footer>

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
