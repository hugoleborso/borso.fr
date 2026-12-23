import { COMPETITION_ENDS_AT, COMPETITION_STARTS_AT } from '@domain/competition-phase.core';
import {
  type CalendarDay,
  listDaysThrough,
  selectMondayOfWeek,
  selectParisDay,
} from '@domain/paris-calendar.core';
import type { StandingsDay } from '../../lib/queries/standings.queries';

export type HeatStep = 'none' | 'faint' | 'light' | 'medium' | 'strong' | 'darkest';

const HEAT_STEPS = [
  'none',
  'faint',
  'light',
  'medium',
  'strong',
  'darkest',
] as const satisfies readonly HeatStep[];
const HOTTEST_STEP = HEAT_STEPS.length - 1;

const FIRST_DAY = selectParisDay(COMPETITION_STARTS_AT);
const LAST_DAY = selectParisDay(new Date(COMPETITION_ENDS_AT.getTime() - 1));
const DAYS_OF_MONTH = listDaysThrough(FIRST_DAY, LAST_DAY);

export const DAYS_BEFORE_THE_FIRST = listDaysThrough(
  selectMondayOfWeek(FIRST_DAY),
  FIRST_DAY,
).slice(1);

export type CalendarCell =
  | { readonly kind: 'to-come'; readonly dayKey: CalendarDay; readonly dayNumber: number }
  | {
      readonly kind: 'begun';
      readonly dayKey: CalendarDay;
      readonly dayNumber: number;
      readonly points: number;
      readonly heatStep: HeatStep;
    };

function selectHeatStep(points: number, busiestPoints: number): HeatStep {
  const step = Math.ceil((points / Math.max(busiestPoints, 1)) * HOTTEST_STEP);
  return HEAT_STEPS[step] ?? 'none';
}

// @FollowsBlueprint core-view-projection
export function layOutCalendarCells(days: readonly StandingsDay[]): readonly CalendarCell[] {
  const pointsByDay = new Map(days.map((day) => [day.dayKey, day.points]));
  const busiestPoints = Math.max(0, ...pointsByDay.values());
  return DAYS_OF_MONTH.map((dayKey, index) => {
    const dayNumber = index + 1;
    const points = pointsByDay.get(dayKey);
    if (points === undefined) return { kind: 'to-come', dayKey, dayNumber };
    return {
      kind: 'begun',
      dayKey,
      dayNumber,
      points,
      heatStep: selectHeatStep(points, busiestPoints),
    };
  });
}

export function selectShownDay(
  days: readonly StandingsDay[],
  tappedDayKey: CalendarDay | null,
): StandingsDay | null {
  return days.find((day) => day.dayKey === tappedDayKey) ?? days.at(-1) ?? null;
}
