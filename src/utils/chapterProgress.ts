/**
 * Unified Chapter Progress Persistence (Fixes Audit #1, #2, #3)
 * Standardizes localStorage read/write across Chapters 1–12 using BOOK_CHAPTERS[i].storageKey
 * with backward-compatible field migration (completedChecks / mcDone / passedGates / passedDerivs).
 */

import { useCallback, useEffect, useState } from 'react';
import { getChapterMeta, type ActiveChapter } from '../data/bookCatalog.ts';

export interface UnifiedChapterProgress {
  completedChecks: string[];
  passedGates: string[];
  passedDerivs: string[];
}

export interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

function getDefaultStorage(): StorageLike | null {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      return window.localStorage;
    }
  } catch {
    // ignore privacy mode / SSR
  }
  return null;
}

function extractStringList(raw: unknown): string[] {
  if (Array.isArray(raw)) {
    return Array.from(new Set(raw.filter((v): v is string => typeof v === 'string' && v.length > 0)));
  }
  if (raw && typeof raw === 'object') {
    return Object.entries(raw as Record<string, unknown>)
      .filter(([, val]) => Boolean(val))
      .map(([k]) => k);
  }
  return [];
}

export function loadChapterProgress(
  chapterId: ActiveChapter,
  storage: StorageLike | null = getDefaultStorage(),
): UnifiedChapterProgress {
  const empty: UnifiedChapterProgress = {
    completedChecks: [],
    passedGates: [],
    passedDerivs: [],
  };
  if (!storage) return empty;
  const meta = getChapterMeta(chapterId);
  try {
    const raw = storage.getItem(meta.storageKey);
    if (!raw) return empty;
    const obj = JSON.parse(raw) as Record<string, unknown>;
    const checks = new Set<string>();
    for (const k of ['completedChecks', 'mcDone', 'microDone', 'checksDone', 'mc']) {
      for (const id of extractStringList(obj[k])) checks.add(id);
    }
    const gates = new Set<string>();
    for (const k of ['passedGates', 'gatesPassed', 'gates']) {
      for (const id of extractStringList(obj[k])) gates.add(id);
    }
    const derivs = new Set<string>(extractStringList(obj.passedDerivs));
    return {
      completedChecks: Array.from(checks),
      passedGates: Array.from(gates),
      passedDerivs: Array.from(derivs),
    };
  } catch {
    return empty;
  }
}

export function saveChapterProgress(
  chapterId: ActiveChapter,
  progress: UnifiedChapterProgress,
  storage: StorageLike | null = getDefaultStorage(),
): void {
  if (!storage) return;
  const meta = getChapterMeta(chapterId);
  try {
    const existingRaw = storage.getItem(meta.storageKey);
    const existing = existingRaw ? (JSON.parse(existingRaw) as Record<string, unknown>) : {};
    const mcDoneMap: Record<string, boolean> = {};
    for (const id of progress.completedChecks) mcDoneMap[id] = true;
    const payload = {
      ...existing,
      completedChecks: progress.completedChecks,
      mcDone: mcDoneMap,
      passedGates: progress.passedGates,
      passedDerivs: progress.passedDerivs,
    };
    storage.setItem(meta.storageKey, JSON.stringify(payload));
  } catch {
    // ignore quota / privacy errors
  }
}

export function useChapterProgress(chapterId: ActiveChapter) {
  const [progress, setProgress] = useState<UnifiedChapterProgress>(() =>
    loadChapterProgress(chapterId),
  );

  useEffect(() => {
    saveChapterProgress(chapterId, progress);
  }, [chapterId, progress]);

  const markCheckPassed = useCallback((id: string, ok: boolean) => {
    if (!ok) return;
    setProgress((prev) =>
      prev.completedChecks.includes(id)
        ? prev
        : { ...prev, completedChecks: [...prev.completedChecks, id] },
    );
  }, []);

  const markGatePassed = useCallback((gateId: string) => {
    setProgress((prev) =>
      prev.passedGates.includes(gateId)
        ? prev
        : { ...prev, passedGates: [...prev.passedGates, gateId] },
    );
  }, []);

  const markDerivPassed = useCallback((derivId: string) => {
    setProgress((prev) =>
      prev.passedDerivs.includes(derivId)
        ? prev
        : { ...prev, passedDerivs: [...prev.passedDerivs, derivId] },
    );
  }, []);

  const mcDoneMap: Record<string, boolean> = {};
  for (const id of progress.completedChecks) mcDoneMap[id] = true;

  return {
    progress,
    mcDoneMap,
    hasGate: (gateId: string) => progress.passedGates.includes(gateId),
    markCheckPassed,
    markGatePassed,
    markDerivPassed,
  };
}
