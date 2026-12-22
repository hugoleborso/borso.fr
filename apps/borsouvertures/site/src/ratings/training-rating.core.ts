import {
  type CardId,
  listReviewEventsInReplayOrder,
  type ReviewEvent,
} from '@domain/review-event.core';
import type { Skill } from '@/training/training-card.types';
import { findCardKind, findCardSkill, SKILLS } from './card-skill.core';
import { groupByKnownKey } from './group-by-key.utils';
import { RETIRED_CARD_RATINGS } from './retired-cards.core';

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

function buildCountedOnceKey(event: ReviewEvent): string {
  return findCardKind(event.cardId) === 'game'
    ? event.cardId
    : `${event.calendarDay} ${event.cardId}`;
}

export function listCountedAnswers(events: readonly ReviewEvent[], now: Date): ReviewEvent[] {
  const countedKeys = new Set<string>();
  return listReviewEventsInReplayOrder(events, now).filter((event) => {
    const key = buildCountedOnceKey(event);
    const isFirst = !countedKeys.has(key);
    countedKeys.add(key);
    return isFirst;
  });
}

function selectCardRating(
  cardId: CardId,
  standing: TrainingStanding,
  ratingByCardId: ReadonlyMap<CardId, number>,
): number | null {
  if (findCardKind(cardId) === 'blunder') return standing.rating;
  return ratingByCardId.get(cardId) ?? RETIRED_CARD_RATINGS.get(cardId) ?? null;
}

function replayAnswer(
  standingBefore: TrainingStanding,
  event: ReviewEvent,
  ratingByCardId: ReadonlyMap<CardId, number>,
): ReplayedAnswer {
  const cardRating = selectCardRating(event.cardId, standingBefore, ratingByCardId);
  const standingAfter =
    cardRating === null
      ? standingBefore
      : projectNextStanding(standingBefore, cardRating, event.outcome === 'recalled');
  return { event, cardRating, standingBefore, standingAfter };
}

export function listReplayedAnswers(
  events: readonly ReviewEvent[],
  ratingByCardId: ReadonlyMap<CardId, number>,
  now: Date,
): ReplayedAnswer[] {
  const standingBySkill = new Map<Skill | null, TrainingStanding>();
  return listCountedAnswers(events, now).map((event) => {
    const skill = findCardSkill(event.cardId);
    const answer = replayAnswer(
      standingBySkill.get(skill) ?? STARTING_STANDING,
      event,
      ratingByCardId,
    );
    standingBySkill.set(skill, answer.standingAfter);
    return answer;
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
  const standing = listCountedAnswers(events, now).reduce(
    (current, event) => replayAnswer(current, event, ratingByCardId).standingAfter,
    STARTING_STANDING,
  );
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
