import type { ActiveChapter } from '../data/bookCatalog.ts';

export type MethodId = 'T1' | 'T2' | 'T3' | 'T4' | 'T5' | 'T6' | 'T7' | 'T8';

export type SourceCourseId =
  | 'circuits'
  | 'signals-dsp'
  | 'em-microwave'
  | 'comm-info'
  | 'prob-stochastic'
  | 'linalg-opt'
  | 'optics-thermo'
  | 'control-comp';

export interface SourceCourseMeta {
  id: SourceCourseId;
  name: string;
  shortName: string;
  coreObjects: string;
}

export interface CoreMethodology {
  id: MethodId;
  name: string;
  shortName: string;
  metaQuestion: string;
  essence: string;
  sourceCourses: SourceCourseId[];
  mathSkeletonTex: string;
  aiEraValue: string;
  frontierDomains: string[];
}

export interface CrossCourseMapping {
  id: string;
  courseId: SourceCourseId;
  courseName: string;
  sourceConcept: string;
  sourceFormula: string;
  sharedSkeleton: string;
  chapterCaseTitle: string;
  chapterCaseDetail: string;
  chapterSection: string;
  methodId: MethodId;
}

export interface TransferProtocol {
  caseName: string;
  sourcePrototype: string;
  migrationIntoChapter: string;
  breakPoint: string;
  frontierTransfer: string;
}

export interface TransferSelfCheck {
  id: string;
  scenarioTitle: string;
  prompt: string;
  options: string[];
  correctIndex: number;
  explanation: string;
}

export interface ChapterMethodologySpec {
  chapter: ActiveChapter;
  chapterTitle: string;
  methodIds: MethodId[];
  guidingQuestion: string;
  thesis: string;
  mappings: CrossCourseMapping[];
  protocol: TransferProtocol;
  selfCheck: TransferSelfCheck;
  relatedChapters: ActiveChapter[];
}

export interface MethodologyValidationResult {
  valid: boolean;
  errors: string[];
}

export const TRANSFER_MASTERY_KEY = 'em_method_transfer_v1';

export function getChaptersByMethodId(
  specs: Record<ActiveChapter, ChapterMethodologySpec>,
  methodId: MethodId
): ChapterMethodologySpec[] {
  return (Object.values(specs) as ChapterMethodologySpec[])
    .filter((s) => s.methodIds.includes(methodId))
    .sort((a, b) => a.chapter - b.chapter);
}

export function getChaptersBySourceCourse(
  specs: Record<ActiveChapter, ChapterMethodologySpec>,
  courseId: SourceCourseId
): ChapterMethodologySpec[] {
  return (Object.values(specs) as ChapterMethodologySpec[])
    .filter((s) => s.mappings.some((m) => m.courseId === courseId))
    .sort((a, b) => a.chapter - b.chapter);
}

export function getCrossCourseCount(
  specs: Record<ActiveChapter, ChapterMethodologySpec>
): { totalMappings: number; totalChapters: number; coveredCourses: number } {
  const list = Object.values(specs) as ChapterMethodologySpec[];
  const courses = new Set<SourceCourseId>();
  let totalMappings = 0;
  for (const s of list) {
    totalMappings += s.mappings.length;
    for (const m of s.mappings) courses.add(m.courseId);
  }
  return {
    totalMappings,
    totalChapters: list.length,
    coveredCourses: courses.size,
  };
}

export function validateMethodologySystem(
  methods: CoreMethodology[],
  courses: SourceCourseMeta[],
  specs: Record<ActiveChapter, ChapterMethodologySpec>
): MethodologyValidationResult {
  const errors: string[] = [];
  const methodSet = new Set<string>(methods.map((m) => m.id));
  const courseSet = new Set<string>(courses.map((c) => c.id));

  if (methods.length !== 8) {
    errors.push(`Expected 8 core methodologies (T1-T8), found ${methods.length}`);
  }

  for (let ch = 1; ch <= 12; ch++) {
    const spec = specs[ch as ActiveChapter];
    if (!spec) {
      errors.push(`Missing methodology spec for chapter ${ch}`);
      continue;
    }
    if (spec.chapter !== ch) {
      errors.push(`Chapter ${ch} spec has mismatched chapter=${spec.chapter}`);
    }
    if (spec.methodIds.length < 2) {
      errors.push(`Chapter ${ch} should reference at least 2 methodologies`);
    }
    for (const mid of spec.methodIds) {
      if (!methodSet.has(mid)) {
        errors.push(`Chapter ${ch} references unknown method ${mid}`);
      }
    }
    if (spec.mappings.length < 2) {
      errors.push(`Chapter ${ch} should have at least 2 cross-course mappings`);
    }
    for (const m of spec.mappings) {
      if (!courseSet.has(m.courseId)) {
        errors.push(`Chapter ${ch} mapping ${m.id} references unknown course ${m.courseId}`);
      }
      if (!methodSet.has(m.methodId)) {
        errors.push(`Chapter ${ch} mapping ${m.id} references unknown method ${m.methodId}`);
      }
      if (!m.chapterSection.trim()) {
        errors.push(`Chapter ${ch} mapping ${m.id} missing chapterSection`);
      }
    }
    const p = spec.protocol;
    if (!p.sourcePrototype.trim() || !p.migrationIntoChapter.trim() || !p.breakPoint.trim() || !p.frontierTransfer.trim()) {
      errors.push(`Chapter ${ch} has incomplete 4-step transfer protocol`);
    }
    const q = spec.selfCheck;
    if (q.options.length < 3 || q.correctIndex < 0 || q.correctIndex >= q.options.length) {
      errors.push(`Chapter ${ch} selfCheck has invalid options or correctIndex`);
    }
    if (!q.explanation.trim()) {
      errors.push(`Chapter ${ch} selfCheck missing explanation`);
    }
  }

  return { valid: errors.length === 0, errors };
}

export function loadTransferCompleted(storage?: Pick<Storage, 'getItem'>): Set<number> {
  try {
    const store = storage ?? (typeof window !== 'undefined' ? window.localStorage : undefined);
    if (!store) return new Set();
    const raw = store.getItem(TRANSFER_MASTERY_KEY);
    if (!raw) return new Set();
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return new Set();
    return new Set(
      parsed.filter((n): n is number => typeof n === 'number' && Number.isInteger(n) && n >= 1 && n <= 12)
    );
  } catch {
    return new Set();
  }
}

export function saveTransferCompleted(
  completed: Set<number>,
  storage?: Pick<Storage, 'setItem'>
): void {
  try {
    const store = storage ?? (typeof window !== 'undefined' ? window.localStorage : undefined);
    if (!store) return;
    store.setItem(TRANSFER_MASTERY_KEY, JSON.stringify(Array.from(completed).sort((a, b) => a - b)));
  } catch {
    // ignore quota / private mode errors
  }
}
