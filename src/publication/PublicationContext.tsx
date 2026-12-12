import { createContext, useContext } from 'react';
import type { ActiveChapter } from '../data/bookCatalog.ts';
import { DEFAULT_STUDY_TRACK, type StudyTrackId } from '../data/studyTrackData.ts';
import {
  DEFAULT_LEARNING_DEPTH,
  type LearningDepthMode,
} from '../utils/learningDepth.ts';
import type { NavHistoryEntry } from '../utils/navHistory.ts';

export interface PublicationContextValue {
  onReturnToBook: (sectionAnchor?: string) => void;
  onSelectChapter: (ch: ActiveChapter, sectionNum?: string) => void;
  onNavigateBookSection: (sectionAnchor: string) => void;
  onOpenSearch: () => void;
  bookmarks: ActiveChapter[];
  completedChapters: ActiveChapter[];
  visitedChapters: ActiveChapter[];
  onToggleBookmark: (ch: ActiveChapter) => void;
  onToggleCompleted: (ch: ActiveChapter) => void;
  studyTrack: StudyTrackId;
  onChangeStudyTrack: (track: StudyTrackId) => void;
  depthMode: LearningDepthMode;
  onChangeDepthMode: (mode: LearningDepthMode) => void;
  presenterMode: boolean;
  onTogglePresenterMode: () => void;
  navHistoryEntries: NavHistoryEntry[];
  navHistoryIndex: number;
  canGoBack: boolean;
  canGoForward: boolean;
  previousNavEntry: NavHistoryEntry | null;
  nextNavEntry: NavHistoryEntry | null;
  originNavEntry: NavHistoryEntry | null;
  onGoBack: () => void;
  onGoForward: () => void;
  onJumpNavHistory: (targetIndex: number) => void;
}

const noop = () => {};

export const PublicationContext = createContext<PublicationContextValue>({
  onReturnToBook: noop,
  onSelectChapter: noop,
  onNavigateBookSection: noop,
  onOpenSearch: noop,
  bookmarks: [],
  completedChapters: [],
  visitedChapters: [],
  onToggleBookmark: noop,
  onToggleCompleted: noop,
  studyTrack: DEFAULT_STUDY_TRACK,
  onChangeStudyTrack: noop,
  depthMode: DEFAULT_LEARNING_DEPTH,
  onChangeDepthMode: noop,
  presenterMode: false,
  onTogglePresenterMode: noop,
  navHistoryEntries: [],
  navHistoryIndex: 0,
  canGoBack: false,
  canGoForward: false,
  previousNavEntry: null,
  nextNavEntry: null,
  originNavEntry: null,
  onGoBack: noop,
  onGoForward: noop,
  onJumpNavHistory: noop,
});

export function usePublication(): PublicationContextValue {
  return useContext(PublicationContext);
}
