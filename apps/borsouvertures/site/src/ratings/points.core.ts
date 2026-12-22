import type { CalendarDay } from '@domain/calendar-day.core';
import type { CardId, CardKind, ReviewEvent } from '@domain/review-event.core';
import { findCardKind } from './card-skill.core';
import { listReplayedAnswers, type ReplayedAnswer } from './training-rating.core';

export const GUESSED_SECONDS_PER_POINT = 4;

export const GUESSED_SECONDS_BY_KIND = {
  move: 20,
  name: 28,
  trap: 60,
  tactic: 60,
  endgame: 60,
  pattern: 40,
  strategy: 60,
  word: 28,
  vision: 20,
  reflex: 60,
  blunder: 80,
  game: 120,
} as const satisfies Record<CardKind, number>;

const RATING_LEAD_THAT_DOUBLES = 400;
const HIGHEST_BONUS_SHARE = 1;

export interface CardPointsInput {
  cardId: CardId;
  cardRating: number | null;
  skillRating: number;
}

export interface PointsProjection {
  total: number;
  pointsByDay: ReadonlyMap<CalendarDay, number>;
}

function measureDifficultyBonus(cardRating: number | null, skillRating: number): number {
  const lead = Math.max(0, (cardRating ?? skillRating) - skillRating);
  return Math.min(HIGHEST_BONUS_SHARE, lead / RATING_LEAD_THAT_DOUBLES);
}

export function computeCardPoints(input: CardPointsInput): number {
  const kind = findCardKind(input.cardId);
  if (kind === null) return 0;
  const basePoints = GUESSED_SECONDS_BY_KIND[kind] / GUESSED_SECONDS_PER_POINT;
  return Math.round(basePoints * (1 + measureDifficultyBonus(input.cardRating, input.skillRating)));
}

function computeAnswerPoints(answer: ReplayedAnswer): number {
  if (answer.event.outcome === 'missed') return 0;
  return computeCardPoints({
    cardId: answer.event.cardId,
    cardRating: answer.cardRating,
    skillRating: answer.standingBefore.rating,
  });
}

// @FollowsBlueprint core-projection
export function projectPoints(
  events: readonly ReviewEvent[],
  ratingByCardId: ReadonlyMap<CardId, number>,
  now: Date,
): PointsProjection {
  const pointsByDay = new Map<CalendarDay, number>();
  let total = 0;
  for (const answer of listReplayedAnswers(events, ratingByCardId, now)) {
    const points = computeAnswerPoints(answer);
    const day = answer.event.calendarDay;
    pointsByDay.set(day, (pointsByDay.get(day) ?? 0) + points);
    total += points;
  }
  return { total, pointsByDay };
}
