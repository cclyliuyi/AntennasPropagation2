import { BOOK_CHAPTERS, type ActiveChapter } from '../data/bookCatalog.ts';
import { STUDY_TRACK_PLANS } from '../data/studyTrackData.ts';

/**
 * Dual-level reading depth mode:
 * - undergrad: Undergraduate cognitive & operational layer ("看得懂 · 想得通 · 仿得出")
 * - grad: Graduate research & innovation layer ("钻得深 · 联得广 · 创得出")
 */
export type LearningDepthMode = 'undergrad' | 'grad';

/**
 * Explicit pedagogical hierarchy badge attached to every section / derivation / sandbox.
 */
export type PedagogyTier = 'ug-core' | 'grad-ext' | 'frontier';

export interface LearningDepthMeta {
  id: LearningDepthMode;
  label: string;
  shortLabel: string;
  motto: string;
  description: string;
  defaultShowDerivationDetail: boolean;
  defaultOpenKernelPeek: boolean;
}

export interface PedagogyTierMeta {
  id: PedagogyTier;
  label: string;
  shortLabel: string;
  glyph: string;
  description: string;
}

export const LEARNING_DEPTH_STORAGE_KEY = 'em_book_depth_v1';
export const DEFAULT_LEARNING_DEPTH: LearningDepthMode = 'undergrad';

export const LEARNING_DEPTH_METAS: Record<LearningDepthMode, LearningDepthMeta> = {
  undergrad: {
    id: 'undergrad',
    label: '本科工程层',
    shortLabel: '本科层',
    motto: '看得懂 · 想得通 · 仿得出',
    description:
      '聚焦物理图像、核心工程公式与标准仿真操作；推导剧场默认聚焦核心主干步，模型边界抽屉按需展开。',
    defaultShowDerivationDetail: false,
    defaultOpenKernelPeek: false,
  },
  grad: {
    id: 'grad',
    label: '研究生深研层',
    shortLabel: '研深层',
    motto: '钻得深 · 联得广 · 创得出',
    description:
      '默认展开完整数学推导细节步与模型有效范围声明（KernelPeek），高亮研究生延伸与前沿选读专题及全书数值基准。',
    defaultShowDerivationDetail: true,
    defaultOpenKernelPeek: true,
  },
};

export const PEDAGOGY_TIER_METAS: Record<PedagogyTier, PedagogyTierMeta> = {
  'ug-core': {
    id: 'ug-core',
    label: '本科必学',
    shortLabel: '本科必学',
    glyph: '●',
    description: '本科核心物理概念、工程公式与基础仿真主干',
  },
  'grad-ext': {
    id: 'grad-ext',
    label: '研究生延伸',
    shortLabel: '研深延伸',
    glyph: '◆',
    description: '严格数学推导、误差边界、互耦综合与数值方法深化',
  },
  frontier: {
    id: 'frontier',
    label: '前沿选读',
    shortLabel: '前沿选读',
    glyph: '✦',
    description: '6G / XL-MIMO / RIS / ISAC / AI 物理反演与跨章综合前沿',
  },
};

/**
 * Curated frontier sections across the 12-chapter monograph.
 * These cover cutting-edge systems, full-wave/AI-physics methods, and cross-chapter capstones.
 */
const FRONTIER_SECTIONS = new Set<string>([
  '1.8', // Terahertz and space-based solar power
  '4.7', // Electrically small antennas & Chu-McLean limit
  '5.12', // Wideband true-time-delay & digital beamforming
  '5.13', // Eight analysis methods
  '6.6', // Feed blockage & Ruze surface RMS tolerance (FAST)
  '6.7', // Cassegrain dual-reflector & aperture capstone
  '7.6', // PIFA & mmWave Antenna-in-Package (AiP)
  '8.1', // MIMO spatial multiplexing, SVD & XL-MIMO near-field
  '8.2', // Adaptive beamforming: MVDR & LMS
  '8.3', // CEM FDTD/MoM/FEM
  '8.5', // Physics-guided array manifold inversion
  '10.5', // GEO/LEO orbital geometry & elevation pass timeline
  '10.7', // Ka-band satellite capstone
  '11.6', // Ionospheric scintillation & space weather
  '12.6', // mmWave sparse channel & Reconfigurable Intelligent Surface (RIS)
  '12.7', // Whole-book end-to-end wireless link capstone (S8)
]);

/**
 * Curated graduate-extension sections (deep analytical derivations, coupling, tolerances, dispersion).
 */
const GRAD_EXT_SECTIONS = new Set<string>([
  '1.4', // Field detachment mechanics
  '2.5', // Far-field approximation error & radiation vector
  '2.4', // Small magnetic loop & electromagnetic duality
  '3.7', // Link budget workshop
  '4.3', // Folded dipoles & baluns
  '4.6', // Helical & log-periodic broadband antennas
  '4.8', // Wire antenna comprehensive capstone
  '5.8', // Dolph-Chebyshev & Taylor sidelobe synthesis
  '5.9', // Planar array & u-v space
  '5.10', // Mutual coupling, phase quantization & engineering errors
  '5.11', // Null-steered array synthesis capstone
  '6.2', // Aperture field 2D Fourier transform duality
  '6.4', // Reflector illumination & spillover efficiency
  '7.4', // Circular polarization perturbation & dual-feed
  '7.5', // Bandwidth, surface waves & substrate Q trade-offs
  '7.7', // Microstrip capstone
  '8.4', // Anechoic chamber, compact range & NF-FF transform
  '8.7', // VNA calibration
  '8.8', // Modern antenna capstone
  '9.5', // Knife-edge diffraction & Cornu spiral
  '9.7', // Ground wave & terrain capstone
  '10.1', // Refractivity N, super-refraction & tropospheric ducting
  '10.4', // Satellite link margins and availability
  '11.2', // Cold plasma dispersion & foF2
  '11.3', // Spherical RK4 ray tracing & skip zone
  '11.5', // Geomagnetic Faraday rotation & dual-frequency GNSS correction
  '11.7', // HF trans-oceanic skywave capstone
  '12.3', // Power delay profile & coherence bandwidth
  '12.4', // Doppler spread, Clarke spectrum & coherence time
  '12.5', // System design / ISAC Pareto
]);

export interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

export function isLearningDepthMode(value: unknown): value is LearningDepthMode {
  return value === 'undergrad' || value === 'grad';
}

export function loadLearningDepth(storage?: StorageLike | null): LearningDepthMode {
  const store =
    storage !== undefined
      ? storage
      : typeof window !== 'undefined'
        ? window.localStorage
        : null;
  if (!store) return DEFAULT_LEARNING_DEPTH;
  try {
    const raw = store.getItem(LEARNING_DEPTH_STORAGE_KEY);
    return isLearningDepthMode(raw) ? raw : DEFAULT_LEARNING_DEPTH;
  } catch {
    return DEFAULT_LEARNING_DEPTH;
  }
}

export function saveLearningDepth(
  mode: LearningDepthMode,
  storage?: StorageLike | null,
): void {
  const store =
    storage !== undefined
      ? storage
      : typeof window !== 'undefined'
        ? window.localStorage
        : null;
  if (!store) return;
  try {
    store.setItem(LEARNING_DEPTH_STORAGE_KEY, mode);
  } catch {
    // ignore storage quota errors
  }
}

/**
 * Normalize section labels such as "§8.5", "11.W", "s11-2" into canonical "chapter.sec" key.
 */
function normalizeSectionKey(chapter: ActiveChapter, sectionNum: string): string {
  const clean = sectionNum.trim().replace(/^§\s*/, '');
  if (clean.includes('.')) return clean;
  return `${chapter}.${clean}`;
}

/**
 * Classify any section across the 12-chapter book into an explicit pedagogy tier:
 *   - ug-core  (本科必学)
 *   - grad-ext (研究生延伸)
 *   - frontier (前沿选读)
 */
export function classifySectionPedagogyTier(
  chapter: ActiveChapter,
  sectionNum: string,
): PedagogyTier {
  const key = normalizeSectionKey(chapter, sectionNum);
  const upper = key.toUpperCase();

  if (FRONTIER_SECTIONS.has(key) || upper.endsWith('.4B')) {
    return 'frontier';
  }
  if (GRAD_EXT_SECTIONS.has(key) || upper.endsWith('.W')) {
    return 'grad-ext';
  }

  // Fallback to 48-hour vs 64-hour study track classification
  const plan = STUDY_TRACK_PLANS[chapter];
  const row = plan?.sectionTiers[key];
  if (row) {
    if (row.core48 === 'required') return 'ug-core';
    if (row.core48 === 'optional' && row.advanced64 === 'recommended') return 'frontier';
    return 'grad-ext';
  }

  return 'ug-core';
}

export function getChapterPedagogyBreakdown(chapter: ActiveChapter): {
  ugCore: number;
  gradExt: number;
  frontier: number;
  total: number;
} {
  const meta = BOOK_CHAPTERS.find((c) => c.id === chapter);
  if (!meta) return { ugCore: 0, gradExt: 0, frontier: 0, total: 0 };

  let ugCore = 0;
  let gradExt = 0;
  let frontier = 0;
  for (const sec of meta.sections) {
    const tier = classifySectionPedagogyTier(chapter, sec.num);
    if (tier === 'ug-core') ugCore += 1;
    else if (tier === 'grad-ext') gradExt += 1;
    else frontier += 1;
  }
  return { ugCore, gradExt, frontier, total: meta.sections.length };
}

export function getBookPedagogyTotals(): {
  ugCore: number;
  gradExt: number;
  frontier: number;
  total: number;
} {
  let ugCore = 0;
  let gradExt = 0;
  let frontier = 0;
  for (const ch of BOOK_CHAPTERS) {
    const b = getChapterPedagogyBreakdown(ch.id);
    ugCore += b.ugCore;
    gradExt += b.gradExt;
    frontier += b.frontier;
  }
  return { ugCore, gradExt, frontier, total: ugCore + gradExt + frontier };
}

/**
 * Determine whether a section should be emphasized or subtly secondary under the chosen depth mode.
 */
export function isSectionEmphasizedForDepth(
  tier: PedagogyTier,
  depthMode: LearningDepthMode,
): boolean {
  if (depthMode === 'grad') {
    return tier === 'grad-ext' || tier === 'frontier';
  }
  return tier === 'ug-core';
}
