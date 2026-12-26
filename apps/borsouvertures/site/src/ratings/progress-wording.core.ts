import type { ParseKeys } from 'i18next';
import type { TimeClassView } from './opening-performance.core';
import { isRatingProvisional, type TrainingStanding } from './training-rating.core';

export interface ProgressNote {
  key: ParseKeys;
  values: Record<string, number>;
}

export interface ProgressReading {
  value: string | null;
  notes: ProgressNote[];
}

export const TIME_CLASS_VIEWS: readonly TimeClassView[] = [
  'all',
  'rapid',
  'blitz',
  'bullet',
  'daily',
];

export const LABEL_KEY_BY_TIME_CLASS_VIEW = {
  all: 'progress.openings.cadence.all',
  rapid: 'progress.openings.cadence.rapid',
  blitz: 'progress.openings.cadence.blitz',
  bullet: 'progress.openings.cadence.bullet',
  daily: 'progress.openings.cadence.daily',
} as const satisfies Record<TimeClassView, ParseKeys>;

const PROVISIONAL_NOTE: ProgressNote = { key: 'progress.provisional', values: {} };

export function selectTimeClassView(value: string): TimeClassView {
  return TIME_CLASS_VIEWS.find((view) => view === value) ?? 'all';
}

export function readStanding(standing: TrainingStanding | null): ProgressReading {
  if (standing === null || standing.answerCount === 0) {
    return { value: null, notes: [{ key: 'progress.openings.no-answer', values: {} }] };
  }
  const count: ProgressNote = {
    key: 'progress.openings.answers',
    values: { count: standing.answerCount },
  };
  return {
    value: String(standing.rating),
    notes: isRatingProvisional(standing) ? [count, PROVISIONAL_NOTE] : [count],
  };
}

// @FollowsBlueprint core-label-key
export function selectTileRating(standing: TrainingStanding | undefined): ProgressNote | null {
  if (standing === undefined || standing.answerCount === 0) return null;
  return {
    key: isRatingProvisional(standing) ? 'train.rating.provisional' : 'train.rating.known',
    values: { rating: standing.rating },
  };
}
