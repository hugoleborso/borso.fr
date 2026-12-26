import type { CardId, ReviewEvent } from '@domain/review-event.core';
import { readPlayedGames } from '@/games/played-games.store';
import { readReplayableAnalyses } from '@/games/replayable-analyses.setup';
import { recordProductEvent } from '@/observability/error-reporting.adapter';
import { readCardRatings } from '@/ratings/card-ratings.setup';
import { type DailyGoal, DEFAULT_DAILY_GOAL } from '@/ratings/daily-goal.core';
import { readNow, readUtcOffsetMinutes, storeReturnFind } from '@/review/review-effects.setup';
import { appendReviewEvent, readReviewLog } from '@/review/review-log.store';
import type { CardState, Scheduler } from '@/review/scheduler.core';
import { readFoundOnReturn, readPickedGoals } from '@/state/appState';
import {
  type Celebration,
  listMissionsJustDone,
  listSummaryCelebrations,
  type ProgressSnapshot,
} from './celebration.core';
import { projectCoachDay, replayStatesBeforeToday } from './coach-day.core';
import { storeReplayedGames } from './replayed-games.setup';

interface SessionProgress {
  statesBeforeToday: ReadonlyMap<CardId, CardState>;
  atStart: ProgressSnapshot;
  beforeAnswer: ProgressSnapshot;
  now: ProgressSnapshot;
}

const session: { progress: SessionProgress | null } = { progress: null };

function readProgressNow(statesBeforeToday: ReadonlyMap<CardId, CardState>): ProgressSnapshot {
  return projectCoachDay({
    events: readReviewLog().events,
    foundOnReturn: readFoundOnReturn(),
    pickedGoals: readPickedGoals(),
    ratingByCardId: readCardRatings(),
    games: readPlayedGames(),
    analyses: readReplayableAnalyses(),
    statesBeforeToday,
    now: readNow(),
    utcOffsetMinutes: readUtcOffsetMinutes(),
  }).progress;
}

export function openSessionProgress(scheduler: Scheduler): void {
  const statesBeforeToday = replayStatesBeforeToday(
    readReviewLog().events,
    scheduler,
    readNow(),
    readUtcOffsetMinutes(),
  );
  const atStart = readProgressNow(statesBeforeToday);
  session.progress = { statesBeforeToday, atStart, beforeAnswer: atStart, now: atStart };
}

function advanceSessionProgress(): void {
  if (session.progress === null) return;
  const { statesBeforeToday, atStart, now: beforeAnswer } = session.progress;
  const now = readProgressNow(statesBeforeToday);
  session.progress = { statesBeforeToday, atStart, beforeAnswer, now };
  for (const mission of listMissionsJustDone(beforeAnswer, now)) {
    recordProductEvent({ name: 'mission_completed', missionId: mission.skill });
  }
}

export function storeSessionAnswer(event: ReviewEvent): void {
  appendReviewEvent(event);
  storeReplayedGames();
  advanceSessionProgress();
}

export function storeSessionReturnFind(cardId: CardId): void {
  storeReturnFind(cardId);
  advanceSessionProgress();
}

export function readSessionGoal(): DailyGoal {
  return session.progress?.now.goal ?? { points: 0, goal: DEFAULT_DAILY_GOAL, isReached: false };
}

export function readLastAnswerPoints(): number {
  if (session.progress === null) return 0;
  const { beforeAnswer, now } = session.progress;
  return Math.max(0, now.goal.points - beforeAnswer.goal.points);
}

// @FollowsBlueprint machine-impure-edge
export function readSessionCelebrations(): Celebration[] {
  if (session.progress === null) return [];
  return listSummaryCelebrations(session.progress.atStart, session.progress.now);
}
