import { COMPETITION_ENDS_AT, COMPETITION_STARTS_AT } from '@domain/competition-phase.core';
import { type CalendarDay, listDaysThrough, selectParisDay } from '@domain/paris-calendar.core';
import type { RankedMember } from './ranking.core';
import { type ScoredSuccess, sumPoints } from './scored-success.core';

const FIRST_DAY = selectParisDay(COMPETITION_STARTS_AT);
const LAST_INSTANT = COMPETITION_ENDS_AT.getTime() - 1;

export interface RaceLine {
  readonly memberId: string;
  readonly pseudo: string;
  readonly cumulativePoints: readonly number[];
}

export interface Race {
  readonly days: readonly CalendarDay[];
  readonly lines: readonly RaceLine[];
}

// @FollowsBlueprint core-projection
export function traceRace(
  successes: readonly ScoredSuccess[],
  ranking: readonly RankedMember[],
  now: Date,
): Race {
  const lastDay = selectParisDay(new Date(Math.min(now.getTime(), LAST_INSTANT)));
  const days = listDaysThrough(FIRST_DAY, lastDay);
  const lines = ranking.map(({ memberId, pseudo }) => {
    const ownSuccesses = successes.filter((success) => success.member.id === memberId);
    return {
      memberId,
      pseudo,
      cumulativePoints: days.map((day) =>
        sumPoints(ownSuccesses.filter((success) => success.day <= day)),
      ),
    };
  });
  return { days, lines };
}
