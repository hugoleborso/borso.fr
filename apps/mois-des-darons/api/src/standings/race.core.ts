import type { CalendarDay } from '@domain/paris-calendar.core';
import { listBegunDays } from './calendar.core';
import type { RankedMember } from './ranking.core';
import { type ScoredSuccess, sumPoints } from './scored-success.core';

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
  const days = listBegunDays(now);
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
