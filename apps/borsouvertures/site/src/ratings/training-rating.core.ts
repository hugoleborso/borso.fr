import type { CalendarDay } from '@domain/calendar-day.core';
import {
  type CardId,
  listReviewEventsInReplayOrder,
  type ReviewEvent,
} from '@domain/review-event.core';
import type { Skill } from '@/training/training-card.types';
import { findCardSkill, SKILLS } from './card-skill.core';
import { groupByKnownKey } from './group-by-key.utils';

export const STARTING_RATING = 1200;
export const KNOWN_RATING_ANSWERS = 5;
export const WEAK_SKILL_GAP = 100;

const EARLY_ANSWERS = 20;
const EARLY_STEP = 40;
const SETTLED_STEP = 20;
const ELO_SCALE = 400;
const ELO_BASE = 10;

export interface TrainingStanding {
  rating: number;
  answerCount: number;
}

export interface ReplayedAnswer {
  event: ReviewEvent;
  cardRating: number | null;
  standingBefore: TrainingStanding;
  standingAfter: TrainingStanding;
}

export interface WeakSkill {
  skill: Skill;
  pointsBelow: number;
}

const STARTING_STANDING: TrainingStanding = { rating: STARTING_RATING, answerCount: 0 };

export function projectNextStanding(
  standing: TrainingStanding,
  cardRating: number,
  isRecalled: boolean,
): TrainingStanding {
  const step = standing.answerCount < EARLY_ANSWERS ? EARLY_STEP : SETTLED_STEP;
  const expected = 1 / (1 + ELO_BASE ** ((cardRating - standing.rating) / ELO_SCALE));
  return {
    rating: standing.rating + step * (Number(isRecalled) - expected),
    answerCount: standing.answerCount + 1,
  };
}

export function listFirstAnswersOfEachDay(
  events: readonly ReviewEvent[],
  now: Date,
): ReviewEvent[] {
  const answeredCardIdsByDay = new Map<CalendarDay, Set<CardId>>();
  return listReviewEventsInReplayOrder(events, now).filter((event) => {
    const answeredCardIds = answeredCardIdsByDay.get(event.calendarDay) ?? new Set<CardId>();
    answeredCardIdsByDay.set(event.calendarDay, answeredCardIds);
    const isFirst = !answeredCardIds.has(event.cardId);
    answeredCardIds.add(event.cardId);
    return isFirst;
  });
}

export function listReplayedAnswers(
  events: readonly ReviewEvent[],
  ratingByCardId: ReadonlyMap<CardId, number>,
  now: Date,
): ReplayedAnswer[] {
  const standingBySkill = new Map<Skill | null, TrainingStanding>();
  return listFirstAnswersOfEachDay(events, now).map((event) => {
    const skill = findCardSkill(event.cardId);
    const cardRating = ratingByCardId.get(event.cardId) ?? null;
    const standingBefore = standingBySkill.get(skill) ?? STARTING_STANDING;
    const standingAfter =
      cardRating === null
        ? standingBefore
        : projectNextStanding(standingBefore, cardRating, event.outcome === 'recalled');
    standingBySkill.set(skill, standingAfter);
    return { event, cardRating, standingBefore, standingAfter };
  });
}

function roundStanding(standing: TrainingStanding): TrainingStanding {
  return { rating: Math.round(standing.rating), answerCount: standing.answerCount };
}

// @FollowsBlueprint core-projection
export function projectSkillRating(
  events: readonly ReviewEvent[],
  ratingByCardId: ReadonlyMap<CardId, number>,
  now: Date,
): TrainingStanding {
  const standing = listFirstAnswersOfEachDay(events, now).reduce((current, event) => {
    const cardRating = ratingByCardId.get(event.cardId);
    return cardRating === undefined
      ? current
      : projectNextStanding(current, cardRating, event.outcome === 'recalled');
  }, STARTING_STANDING);
  return roundStanding(standing);
}

export function projectSkillRatings(
  events: readonly ReviewEvent[],
  ratingByCardId: ReadonlyMap<CardId, number>,
  now: Date,
): ReadonlyMap<Skill, TrainingStanding> {
  return new Map(
    SKILLS.map((skill) => [
      skill,
      projectSkillRating(
        events.filter((event) => findCardSkill(event.cardId) === skill),
        ratingByCardId,
        now,
      ),
    ]),
  );
}

export function projectOpeningRatings(
  events: readonly ReviewEvent[],
  ratingByCardId: ReadonlyMap<CardId, number>,
  openingIdByCardId: ReadonlyMap<CardId, string>,
  now: Date,
): ReadonlyMap<string, TrainingStanding> {
  const eventsByOpeningId = groupByKnownKey(events, (event) => openingIdByCardId.get(event.cardId));
  return new Map(
    [...eventsByOpeningId].map(([openingId, openingEvents]) => [
      openingId,
      projectSkillRating(openingEvents, ratingByCardId, now),
    ]),
  );
}

export function isRatingProvisional(standing: TrainingStanding): boolean {
  return standing.answerCount < KNOWN_RATING_ANSWERS;
}

export function selectAnsweredRating(standing: TrainingStanding | undefined): number | undefined {
  return standing === undefined || standing.answerCount === 0 ? undefined : standing.rating;
}

export function measureSkillWeaknesses(
  ratings: ReadonlyMap<Skill, TrainingStanding>,
): ReadonlyMap<Skill, number> {
  const known = [...ratings].filter(([, standing]) => !isRatingProvisional(standing));
  const average = known.reduce((sum, [, standing]) => sum + standing.rating, 0) / known.length;
  return new Map(
    known.map(([skill, standing]) => [skill, Math.max(0, Math.round(average - standing.rating))]),
  );
}

export function findWeakSkill(ratings: ReadonlyMap<Skill, TrainingStanding>): WeakSkill | null {
  const [weakest] = [...measureSkillWeaknesses(ratings)]
    .map(([skill, pointsBelow]) => ({ skill, pointsBelow }))
    .filter((weakness) => weakness.pointsBelow >= WEAK_SKILL_GAP)
    .toSorted((left, right) => right.pointsBelow - left.pointsBelow);
  return weakest ?? null;
}
