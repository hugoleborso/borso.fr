import { deriveCalendarDay } from '@domain/calendar-day.core';
import type { ReviewEvent } from '@domain/review-event.core';
import {
  openSessionProgress,
  readLastAnswerPoints,
  readSessionGoal,
  storeSessionAnswer,
  storeSessionReturnFind,
} from '@/coach/session-progress.setup';
import { isMotionReduced } from '@/lib/motion.setup';
import { readCardRatings } from '@/ratings/card-ratings.setup';
import { findCardSkill } from '@/ratings/card-skill.core';
import { projectSkillRating } from '@/ratings/training-rating.core';
import {
  buildUuid,
  readNow,
  readUtcOffsetMinutes,
  reviewEffects,
} from '@/review/review-effects.setup';
import { replayCardStates, type Scheduler } from '@/review/scheduler.core';
import {
  listCardsOfGame,
  selectSessionCards,
  SESSION_LENGTH_BY_SKILL,
} from './session-selection.core';
import type { Skill, TrainingSource } from './training-card.types';
import type { TrainingMachineOptions, TrainingSessionStart } from './training-machine.types';

// @FollowsBlueprint machine-impure-edge
export const trainingEffects: TrainingMachineOptions = {
  ...reviewEffects,
  storeReviewEvent: storeSessionAnswer,
  storeReturnFind: storeSessionReturnFind,
  selectCardPoints: readLastAnswerPoints,
  readDailyGoal: readSessionGoal,
  isMotionReduced,
};

interface TrainingSessionInput {
  skill: Skill;
  gameId: string | null;
  source: TrainingSource;
  scheduler: Scheduler;
  events: readonly ReviewEvent[];
}

export function selectTrainingSession(input: TrainingSessionInput): TrainingSessionStart {
  const { skill, gameId, source, scheduler, events } = input;
  const now = readNow();
  const utcOffsetMinutes = readUtcOffsetMinutes();
  const seed = buildUuid();
  const skillEvents = events.filter((event) => findCardSkill(event.cardId) === skill);
  openSessionProgress(scheduler);
  const cards = selectSessionCards({
    cards: listCardsOfGame(source.listCards(), gameId),
    states: replayCardStates(events, scheduler, now),
    rating: projectSkillRating(skillEvents, readCardRatings(), now).rating,
    today: deriveCalendarDay(now, utcOffsetMinutes),
    utcOffsetMinutes,
    count: SESSION_LENGTH_BY_SKILL[skill],
    seed,
  });
  return { skill, cards, seed };
}
