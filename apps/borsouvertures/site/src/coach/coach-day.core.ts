import { type CalendarDay, countDaysBetween, deriveCalendarDay } from '@domain/calendar-day.core';
import type { CardId, ReviewEvent } from '@domain/review-event.core';
import type { GameAnalysis, PlayedGame } from '@/games/played-game.types';
import { type CardRatings, listGameBlunders } from '@/ratings/card-ratings.core';
import { findCardSkill, SKILLS } from '@/ratings/card-skill.core';
import {
  mapOpeningNameById,
  type OpeningByKey,
  pickOpeningIds,
} from '@/ratings/opening-record.core';
import { projectPoints } from '@/ratings/points.core';
import { projectRatingGaps } from '@/ratings/rating-gap.core';
import { findWeakSkill, projectSkillRatings } from '@/ratings/training-rating.core';
import { type CardState, replayCardStates, type Scheduler } from '@/review/scheduler.core';
import { projectProgressSnapshot, type ProgressSnapshot } from './celebration.core';
import { listClockSignals } from './clock.core';
import type { CoachSituation, OpeningGapReading } from './coach-advice.core';
import {
  countWaitingBlunders,
  findNextMission,
  projectMissions,
  selectEventsBefore,
} from './mission.core';

const MILLISECONDS_PER_MINUTE = 60 * 1000;

export interface CoachDayInput {
  events: readonly ReviewEvent[];
  ratingByCardId: CardRatings;
  games: readonly PlayedGame[];
  analyses: readonly GameAnalysis[];
  statesBeforeToday: ReadonlyMap<CardId, CardState>;
  now: Date;
  utcOffsetMinutes: number;
}

export interface CoachDay {
  today: CalendarDay;
  waitingBlunders: number;
  progress: ProgressSnapshot;
}

export interface CoachSituationInput extends CoachDayInput {
  openingByGameId: OpeningByKey;
  openingByCardId: OpeningByKey;
}

export function replayStatesBeforeToday(
  events: readonly ReviewEvent[],
  scheduler: Scheduler,
  now: Date,
  utcOffsetMinutes: number,
): ReadonlyMap<CardId, CardState> {
  const today = deriveCalendarDay(now, utcOffsetMinutes);
  return replayCardStates(selectEventsBefore(events, today), scheduler, now);
}

// @FollowsBlueprint core-projection
export function projectCoachDay(input: CoachDayInput): CoachDay {
  const { events, ratingByCardId, statesBeforeToday, now, utcOffsetMinutes } = input;
  const today = deriveCalendarDay(now, utcOffsetMinutes);
  const missionInput = {
    events,
    ratingByCardId,
    statesBeforeToday,
    blunderCards: listGameBlunders(input.games, input.analyses).map(({ cardId, analysedAt }) => ({
      cardId,
      foundOn: deriveCalendarDay(new Date(analysedAt), utcOffsetMinutes),
    })),
    availableSkills: SKILLS,
    today,
    utcOffsetMinutes,
    now,
  };
  return {
    today,
    waitingBlunders: countWaitingBlunders(missionInput),
    progress: projectProgressSnapshot(
      projectPoints(events, ratingByCardId, now),
      projectMissions(missionInput),
      today,
    ),
  };
}

function readLocalHour(now: Date, utcOffsetMinutes: number): number {
  return new Date(now.getTime() + utcOffsetMinutes * MILLISECONDS_PER_MINUTE).getUTCHours();
}

function countDaysSinceLastAnswer(
  events: readonly ReviewEvent[],
  today: CalendarDay,
): number | null {
  const lastDay = events
    .map((event) => event.calendarDay)
    .toSorted((left, right) => left.localeCompare(right, 'en'))
    .at(-1);
  return lastDay === undefined ? null : countDaysBetween(lastDay, today);
}

function readOpeningGap(input: CoachSituationInput): OpeningGapReading | null {
  const nameById = mapOpeningNameById([input.openingByGameId]);
  const [first] = projectRatingGaps({
    ...input,
    openingIdByGameId: pickOpeningIds(input.openingByGameId),
    openingIdByCardId: pickOpeningIds(input.openingByCardId),
  });
  if (first === undefined) return null;
  const { openingId, verdict, gap } = first;
  return { verdict, openingName: String(nameById.get(openingId)), gap };
}

export function projectCoachSituation(input: CoachSituationInput, day: CoachDay): CoachSituation {
  const { events, now } = input;
  return {
    today: day.today,
    localHour: readLocalHour(now, input.utcOffsetMinutes),
    daysSinceLastAnswer: countDaysSinceLastAnswer(events, day.today),
    streakDays: day.progress.streakDays,
    goal: day.progress.goal,
    waitingBlunders: day.waitingBlunders,
    hasReplayedBlunderToday: events.some(
      (event) => event.calendarDay === day.today && findCardSkill(event.cardId) === 'blunders',
    ),
    gap: readOpeningGap(input),
    clockSignal: listClockSignals(input.games, input.analyses)[0] ?? null,
    weakSkill: findWeakSkill(projectSkillRatings(events, input.ratingByCardId, now)),
    nextMissionSkill: findNextMission(day.progress.missions)?.skill ?? null,
  };
}
