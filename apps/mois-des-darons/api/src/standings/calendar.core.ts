import { COMPETITION_ENDS_AT, COMPETITION_STARTS_AT } from '@domain/competition-phase.core';
import { type CalendarDay, listDaysThrough, selectParisDay } from '@domain/paris-calendar.core';
import { compareInFrenchOrder, type ScoredSuccess, sumPoints } from './scored-success.core';

const FIRST_DAY = selectParisDay(COMPETITION_STARTS_AT);
const LAST_INSTANT = COMPETITION_ENDS_AT.getTime() - 1;

export interface DaySuccess {
  readonly memberId: string;
  readonly pseudo: string;
  readonly taskTitle: string;
  readonly points: number;
}

export interface ScoredDay {
  readonly dayKey: CalendarDay;
  readonly points: number;
  readonly successes: readonly DaySuccess[];
}

export function listBegunDays(now: Date): readonly CalendarDay[] {
  const lastDay = selectParisDay(new Date(Math.min(now.getTime(), LAST_INSTANT)));
  return listDaysThrough(FIRST_DAY, lastDay);
}

function compareWithinDay(left: DaySuccess, right: DaySuccess): number {
  return (
    right.points - left.points ||
    compareInFrenchOrder(left.pseudo, right.pseudo) ||
    compareInFrenchOrder(left.taskTitle, right.taskTitle)
  );
}

// @FollowsBlueprint core-projection
export function buildCalendar(
  successes: readonly ScoredSuccess[],
  now: Date,
): readonly ScoredDay[] {
  return listBegunDays(now).map((dayKey) => {
    const successesOfDay = successes.filter((success) => success.day === dayKey);
    return {
      dayKey,
      points: sumPoints(successesOfDay),
      successes: successesOfDay
        .map(({ member, task, points }) => ({
          memberId: member.id,
          pseudo: member.pseudo,
          taskTitle: task.title,
          points,
        }))
        .toSorted(compareWithinDay),
    };
  });
}
