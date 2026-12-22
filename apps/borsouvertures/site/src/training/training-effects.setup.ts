import type { ReviewEvent } from '@domain/review-event.core';
import { deriveCalendarDay } from '@domain/calendar-day.core';
import {
  buildUuid,
  readNow,
  readUtcOffsetMinutes,
  reviewEffects,
} from '@/review/review-effects.setup';
import { readReviewLog } from '@/review/review-log.store';
import { replayCardStates, type Scheduler } from '@/review/scheduler.core';
import { POINTS_PER_RECALLED_CARD, projectDailyGoal } from './daily-goal.core';
import {
  listCardsOfGame,
  selectSessionCards,
  SESSION_LENGTH_BY_SKILL,
} from './session-selection.core';
import type { Skill, TrainingSource } from './training-card.types';
import type {
  DailyGoal,
  TrainingMachineOptions,
  TrainingSessionStart,
} from './training-machine.types';

const STARTING_RATING = 1200;

function readDailyGoal(): DailyGoal {
  return projectDailyGoal(
    readReviewLog().events,
    deriveCalendarDay(readNow(), readUtcOffsetMinutes()),
  );
}

// @FollowsBlueprint machine-impure-edge
export const trainingEffects: TrainingMachineOptions = {
  ...reviewEffects,
  selectCardPoints: () => POINTS_PER_RECALLED_CARD,
  readDailyGoal,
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
  const cards = selectSessionCards({
    cards: listCardsOfGame(source.listCards(), gameId),
    states: replayCardStates(events, scheduler, now),
    rating: STARTING_RATING,
    today: deriveCalendarDay(now, utcOffsetMinutes),
    utcOffsetMinutes,
    count: SESSION_LENGTH_BY_SKILL[skill],
    seed,
  });
  return { skill, cards, seed };
}
