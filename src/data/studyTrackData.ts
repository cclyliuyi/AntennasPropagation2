import type { ActiveChapter } from './bookCatalog.ts';

export type StudyTrackId = 'core48' | 'advanced64' | 'engineering';

export type SectionTier = 'required' | 'recommended' | 'optional';

export interface StudyTrackMeta {
  id: StudyTrackId;
  label: string;
  shortLabel: string;
  targetHours: string;
  audience: string;
  guidanceNote: string;
}

export interface ChapterTrackPlan {
  chapter: ActiveChapter;
  hours: Record<StudyTrackId, number>;
  sectionTiers: Record<string, Record<StudyTrackId, SectionTier>>;
}

export const STUDY_TRACK_STORAGE_KEY = 'em_study_track_v1';

export const DEFAULT_STUDY_TRACK: StudyTrackId = 'advanced64';

export const STUDY_TRACK_METAS: Record<StudyTrackId, StudyTrackMeta> = {
  core48: {
    id: 'core48',
    label: '48 学时核心必修',
    shortLabel: '48 学时核心',
    targetHours: '48 学时',
    audience: '电子信息 / 通信工程本科核心必修课',
    guidanceNote: '聚焦辐射机理、天线指标、振子、均匀阵、口径与四大传播机制主干，拓展小节标为选学。',
  },
  advanced64: {
    id: 'advanced64',
    label: '64 学时完整拔高',
    shortLabel: '64 学时完整',
    targetHours: '64 学时',
    audience: '拔尖班 / 荣誉课程 / 研究生衔接培养',
    guidanceNote: '全书 12 章完整展开，涵盖 FDTD 数值细节、Ruze 公差、MIMO/自适应阵列与毫米波 RIS 综合。',
  },
  engineering: {
    id: 'engineering',
    label: '工程速查与实战',
    shortLabel: '工程速查',
    targetHours: '按需查阅',
    audience: '射频/天线研发工程师与竞赛备赛读者',
    guidanceNote: '优先高亮链路预算、阻抗匹配、阵元间距与副瓣综合、雨衰可用度及综合设计实验小节。',
  },
};

export const STUDY_TRACK_ORDER: StudyTrackId[] = ['core48', 'advanced64', 'engineering'];

function t(
  core48: SectionTier,
  advanced64: SectionTier,
  engineering: SectionTier,
): Record<StudyTrackId, SectionTier> {
  return { core48, advanced64, engineering };
}

export const STUDY_TRACK_PLANS: Record<ActiveChapter, ChapterTrackPlan> = {
  1: {
    chapter: 1,
    hours: { core48: 2, advanced64: 3, engineering: 0 },
    sectionTiers: {
      '1.0': t('required', 'required', 'optional'),
      '1.1': t('required', 'required', 'required'),
      '1.2': t('required', 'required', 'optional'),
      '1.3': t('required', 'required', 'recommended'),
      '1.4': t('recommended', 'required', 'optional'),
      '1.5': t('optional', 'recommended', 'optional'),
      '1.6': t('required', 'required', 'required'),
      '1.7': t('recommended', 'recommended', 'required'),
      '1.8': t('optional', 'optional', 'optional'),
      '1.9': t('recommended', 'recommended', 'optional'),
    },
  },
  2: {
    chapter: 2,
    hours: { core48: 4, advanced64: 5, engineering: 0 },
    sectionTiers: {
      '2.0': t('required', 'required', 'optional'),
      '2.1': t('required', 'required', 'optional'),
      '2.2': t('required', 'required', 'recommended'),
      '2.3': t('required', 'required', 'required'),
      '2.4': t('required', 'required', 'recommended'),
      '2.5': t('optional', 'required', 'optional'),
      '2.6': t('optional', 'recommended', 'recommended'),
      '2.7': t('required', 'required', 'required'),
    },
  },
  3: {
    chapter: 3,
    hours: { core48: 4, advanced64: 5, engineering: 0 },
    sectionTiers: {
      '3.0': t('required', 'required', 'optional'),
      '3.1': t('required', 'required', 'required'),
      '3.2': t('required', 'required', 'required'),
      '3.3': t('required', 'required', 'required'),
      '3.4': t('required', 'required', 'required'),
      '3.5': t('required', 'required', 'required'),
      '3.6': t('required', 'required', 'required'),
      '3.7': t('optional', 'recommended', 'recommended'),
      '3.8': t('required', 'required', 'optional'),
    },
  },
  4: {
    chapter: 4,
    hours: { core48: 5, advanced64: 6, engineering: 0 },
    sectionTiers: {
      '4.0': t('required', 'required', 'optional'),
      '4.1': t('required', 'required', 'recommended'),
      '4.2': t('required', 'required', 'required'),
      '4.3': t('optional', 'required', 'recommended'),
      '4.4': t('required', 'required', 'recommended'),
      '4.5': t('required', 'required', 'required'),
      '4.6': t('optional', 'recommended', 'recommended'),
      '4.7': t('optional', 'required', 'required'),
      '4.8': t('recommended', 'required', 'required'),
      '4.9': t('required', 'required', 'optional'),
    },
  },
  5: {
    chapter: 5,
    hours: { core48: 7, advanced64: 10, engineering: 0 },
    sectionTiers: {
      '5.0': t('required', 'required', 'optional'),
      '5.1': t('required', 'required', 'optional'),
      '5.2': t('required', 'required', 'required'),
      '5.3': t('required', 'required', 'required'),
      '5.4': t('required', 'required', 'recommended'),
      '5.5': t('required', 'required', 'required'),
      '5.6': t('required', 'required', 'required'),
      '5.7': t('required', 'required', 'recommended'),
      '5.8': t('required', 'required', 'required'),
      '5.9': t('recommended', 'required', 'required'),
      '5.10': t('optional', 'required', 'required'),
      '5.11': t('recommended', 'required', 'required'),
      '5.12': t('optional', 'recommended', 'recommended'),
      '5.13': t('optional', 'recommended', 'optional'),
      '5.14': t('required', 'required', 'optional'),
    },
  },
  6: {
    chapter: 6,
    hours: { core48: 4, advanced64: 6, engineering: 0 },
    sectionTiers: {
      '6.0': t('required', 'required', 'optional'),
      '6.1': t('required', 'required', 'optional'),
      '6.2': t('required', 'required', 'recommended'),
      '6.3': t('required', 'required', 'recommended'),
      '6.4': t('required', 'required', 'required'),
      '6.5': t('required', 'required', 'required'),
      '6.6': t('optional', 'required', 'required'),
      '6.7': t('optional', 'recommended', 'required'),
      '6.8': t('required', 'required', 'optional'),
    },
  },
  7: {
    chapter: 7,
    hours: { core48: 4, advanced64: 5, engineering: 0 },
    sectionTiers: {
      '7.0': t('required', 'required', 'optional'),
      '7.1': t('required', 'required', 'required'),
      '7.2': t('required', 'required', 'recommended'),
      '7.3': t('required', 'required', 'required'),
      '7.4': t('required', 'required', 'required'),
      '7.5': t('optional', 'required', 'required'),
      '7.6': t('optional', 'recommended', 'required'),
      '7.7': t('recommended', 'required', 'required'),
      '7.8': t('required', 'required', 'optional'),
    },
  },
  8: {
    chapter: 8,
    hours: { core48: 4, advanced64: 6, engineering: 0 },
    sectionTiers: {
      '8.0': t('required', 'required', 'optional'),
      '8.1': t('required', 'required', 'required'),
      '8.2': t('required', 'required', 'required'),
      '8.3': t('optional', 'required', 'recommended'),
      '8.4': t('optional', 'recommended', 'required'),
      '8.5': t('optional', 'recommended', 'recommended'),
      '8.6': t('required', 'required', 'required'),
      '8.7': t('required', 'required', 'required'),
      '8.8': t('recommended', 'required', 'required'),
      '8.9': t('required', 'required', 'optional'),
    },
  },
  9: {
    chapter: 9,
    hours: { core48: 4, advanced64: 5, engineering: 0 },
    sectionTiers: {
      '9.0': t('required', 'required', 'optional'),
      '9.1': t('required', 'required', 'required'),
      '9.2': t('required', 'required', 'required'),
      '9.3': t('required', 'required', 'required'),
      '9.4': t('required', 'required', 'recommended'),
      '9.5': t('required', 'required', 'required'),
      '9.6': t('required', 'required', 'required'),
      '9.7': t('optional', 'recommended', 'recommended'),
      '9.8': t('required', 'required', 'optional'),
    },
  },
  10: {
    chapter: 10,
    hours: { core48: 3, advanced64: 4, engineering: 0 },
    sectionTiers: {
      '10.0': t('required', 'required', 'optional'),
      '10.1': t('required', 'required', 'recommended'),
      '10.2': t('required', 'required', 'required'),
      '10.3': t('required', 'required', 'required'),
      '10.4': t('optional', 'required', 'recommended'),
      '10.5': t('optional', 'recommended', 'recommended'),
      '10.6': t('required', 'required', 'required'),
      '10.7': t('recommended', 'required', 'required'),
      '10.8': t('required', 'required', 'optional'),
    },
  },
  11: {
    chapter: 11,
    hours: { core48: 3, advanced64: 4, engineering: 0 },
    sectionTiers: {
      '11.0': t('required', 'required', 'optional'),
      '11.1': t('required', 'required', 'optional'),
      '11.2': t('required', 'required', 'recommended'),
      '11.3': t('required', 'required', 'recommended'),
      '11.4': t('required', 'required', 'required'),
      '11.5': t('required', 'required', 'required'),
      '11.6': t('optional', 'recommended', 'recommended'),
      '11.7': t('recommended', 'required', 'required'),
      '11.8': t('required', 'required', 'optional'),
    },
  },
  12: {
    chapter: 12,
    hours: { core48: 4, advanced64: 5, engineering: 0 },
    sectionTiers: {
      '12.0': t('required', 'required', 'optional'),
      '12.1': t('required', 'required', 'required'),
      '12.2': t('required', 'required', 'required'),
      '12.3': t('required', 'required', 'required'),
      '12.4': t('required', 'required', 'required'),
      '12.5': t('required', 'required', 'recommended'),
      '12.6': t('optional', 'recommended', 'recommended'),
      '12.7': t('required', 'required', 'required'),
      '12.8': t('required', 'required', 'optional'),
    },
  },
};
