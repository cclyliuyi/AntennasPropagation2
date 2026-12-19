import React, { useEffect } from 'react';
import { X } from 'lucide-react';
import { ANTENNA_CATEGORIES, PLANNED_100_ROADMAP } from '../data/catalog';

interface RoadmapDrawerProps {
  onClose: () => void;
  onOpenSpecimenById: (id: string) => void;
}

export const RoadmapDrawer: React.FC<RoadmapDrawerProps> = ({
  onClose,
  onOpenSpecimenById,
}) => {
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  const liveTotal = PLANNED_100_ROADMAP.filter((r) => r.implemented).length;

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-slate-950/45 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="roadmap-title"
      onClick={onClose}
    >
      <div
        className="flex h-full w-full max-w-3xl flex-col bg-white shadow-2xl border-l border-slate-200"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4">
          <div>
            <h2 id="roadmap-title" className="text-lg font-semibold text-slate-900">
              天线博物馆 · 馆藏名录
            </h2>
            <p className="mt-0.5 text-xs text-slate-500">
              纵跨 ELF (76 Hz) 至太赫兹 (5 THz) · 已上线 {liveTotal} 款 / 规划总谱 {PLANNED_100_ROADMAP.length} 款
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-900 cursor-pointer"
            aria-label="关闭馆藏名录"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-6 py-6 space-y-8">
          {ANTENNA_CATEGORIES.map((cat) => {
            const entries = PLANNED_100_ROADMAP.filter((r) => r.categoryId === cat.id);
            const liveCount = entries.filter((e) => e.implemented).length;
            return (
              <section key={cat.id}>
                <div className="flex items-baseline justify-between border-b border-slate-200 pb-2">
                  <div className="flex items-baseline gap-2.5">
                    <span className="font-mono text-xs text-teal-800">{cat.code}</span>
                    <h3 className="text-sm font-semibold text-slate-900">{cat.nameZh}</h3>
                    <span className="text-xs text-slate-400">{cat.nameEn}</span>
                  </div>
                  <span className="font-mono text-[11px] text-slate-500">
                    已上线 {liveCount} / {entries.length}
                  </span>
                </div>

                <div className="mt-3 grid grid-cols-1 gap-1.5 sm:grid-cols-2">
                  {entries.map((entry) =>
                    entry.implemented ? (
                      <button
                        key={entry.id}
                        type="button"
                        onClick={() => {
                          onOpenSpecimenById(entry.id);
                          onClose();
                        }}
                        className="flex items-baseline justify-between gap-2 border border-teal-800/30 bg-teal-50/40 px-3 py-2 text-left hover:border-teal-800 hover:bg-teal-50 transition-colors cursor-pointer"
                      >
                        <span className="truncate text-xs font-medium text-teal-950">
                          <span className="mr-1.5 font-mono text-[11px] text-teal-800">
                            #{entry.id}
                          </span>
                          {entry.nameZh}
                        </span>
                        <span className="shrink-0 font-mono text-[10.5px] text-teal-800">
                          已渲染 ↗
                        </span>
                      </button>
                    ) : (
                      <div
                        key={entry.id}
                        className="flex items-baseline justify-between gap-2 border border-slate-100 bg-slate-50/40 px-3 py-2"
                      >
                        <span className="truncate text-xs text-slate-600">
                          <span className="mr-1.5 font-mono text-[11px] text-slate-400">
                            #{entry.id}
                          </span>
                          {entry.nameZh}
                        </span>
                        <span className="shrink-0 font-mono text-[10.5px] text-slate-400">
                          {entry.band}
                        </span>
                      </div>
                    )
                  )}
                </div>
              </section>
            );
          })}
        </div>
      </div>
    </div>
  );
};
