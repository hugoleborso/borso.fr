import type { ParseKeys } from 'i18next';
import type { TimeClass } from '@/games/played-game.types';
import {
  type GamePerformance,
  KNOWN_PERFORMANCE_GAMES,
  type TimeClassView,
} from './opening-performance.core';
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

const SCALE_KEY_BY_TIME_CLASS = {
  rapid: 'progress.openings.scale.rapid',
  blitz: 'progress.openings.scale.blitz',
  bullet: 'progress.openings.scale.bullet',
  daily: 'progress.openings.scale.daily',
} as const satisfies Record<TimeClass, ParseKeys>;

const PROVISIONAL_NOTE: ProgressNote = { key: 'progress.provisional', values: {} };

export function selectTimeClassView(value: string): TimeClassView {
  return TIME_CLASS_VIEWS.find((view) => view === value) ?? 'all';
}

export function formatEdge(edge: number): string {
  return edge > 0 ? `+${edge}` : String(edge);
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

export function selectTileRating(standing: TrainingStanding | undefined): ProgressNote | null {
  if (standing === undefined) return null;
  if (standing.answerCount === 0) return { key: 'train.rating.unknown', values: {} };
  return {
    key: isRatingProvisional(standing) ? 'train.rating.provisional' : 'train.rating.known',
    values: { rating: standing.rating },
  };
}

// @FollowsBlueprint core-label-key
export function readPerformance(performance: GamePerformance | null): ProgressReading {
  if (performance === null || performance.games === 0) {
    return { value: null, notes: [{ key: 'progress.openings.no-game', values: {} }] };
  }
  const count: ProgressNote = {
    key: 'progress.openings.games-count',
    values: { count: performance.games },
  };
  const { performance: rating, performanceMinusOwnRating: edge, anchorTimeClass } = performance;
  if (rating === null || edge === null || anchorTimeClass === null) {
    return {
      value: null,
      notes: [
        count,
        { key: 'progress.openings.too-few', values: { count: KNOWN_PERFORMANCE_GAMES } },
      ],
    };
  }
  const scale: ProgressNote = { key: SCALE_KEY_BY_TIME_CLASS[anchorTimeClass], values: { rating } };
  return {
    value: formatEdge(edge),
    notes: performance.isProvisional ? [count, PROVISIONAL_NOTE, scale] : [count, scale],
  };
}
