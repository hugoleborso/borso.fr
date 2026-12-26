import { type CalendarDay, countDaysBetween, deriveCalendarDay } from '@domain/calendar-day.core';
import type { CardId, ReviewEvent } from '@domain/review-event.core';
import { buildBlunderCardId, listBlundersToReplay } from '@/games/blunder-cards.core';
import type { GameAnalysis, PlayedGame } from '@/games/played-game.types';
import type { CardRatings } from '@/ratings/card-ratings.core';
import { findCardSkill, SKILLS } from '@/ratings/card-skill.core';
import type { PickedGoal } from '@/ratings/daily-goal.core';
import { groupByKnownKey } from '@/ratings/group-by-key.utils';
import {
  mapOpeningNameById,
  type OpeningByKey,
  pickOpeningIds,
} from '@/ratings/opening-record.core';
import { projectPoints } from '@/ratings/points.core';
import { projectRatingGaps } from '@/ratings/rating-gap.core';
import { findWeakSkill, projectSkillRatings } from '@/ratings/training-rating.core';
import { type CardState, replayCardStates, type Scheduler } from '@/review/scheduler.core';
import type { FoundOnReturn } from '@/state/persistedState.utils';
import { projectProgressSnapshot, type ProgressSnapshot } from './celebration.core';
import { listClockSignals } from './clock.core';
import type { CoachSituation, OpeningGapReading } from './coach-advice.core';
import {
  type BlunderCard,
  countWaitingBlunders,
  findNextMission,
  projectMissions,
  selectEventsBefore,
} from './mission.core';

const MILLISECONDS_PER_MINUTE = 60 * 1000;

export interface CoachDayInput {
  events: readonly ReviewEvent[];
  foundOnReturn: FoundOnReturn | null;
  pickedGoals: readonly PickedGoal[];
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

function listFoundBlunders({ games, analyses, utcOffsetMinutes }: CoachDayInput): BlunderCard[] {
  const analysesByGameId = groupByKnownKey(analyses, (analysis) => analysis.id);
  return games.flatMap((game) =>
    (analysesByGameId.get(game.id) ?? []).flatMap((analysis) => {
      const foundOn = deriveCalendarDay(new Date(analysis.analysedAt), utcOffsetMinutes);
      return listBlundersToReplay(game, analysis).map(({ ply }) => ({
        cardId: buildBlunderCardId(game.id, ply),
        foundOn,
      }));
    }),
  );
}

// @FollowsBlueprint core-projection
export function projectCoachDay(input: CoachDayInput): CoachDay {
  const { events, ratingByCardId, statesBeforeToday, now, utcOffsetMinutes } = input;
  const today = deriveCalendarDay(now, utcOffsetMinutes);
  const missionInput = {
    events,
    foundOnReturn: input.foundOnReturn,
    ratingByCardId,
    statesBeforeToday,
    blunderCards: listFoundBlunders(input),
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
      input.pickedGoals,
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
  if (events.length === 0) return null;
  return events.reduce(
    (fewestDays, event) => Math.min(fewestDays, countDaysBetween(event.calendarDay, today)),
    Number.POSITIVE_INFINITY,
  );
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
