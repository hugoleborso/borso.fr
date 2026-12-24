import { COMPETITION_ENDS_AT, COMPETITION_STARTS_AT } from '@domain/competition-phase.core';
import {
  type CalendarDay,
  listDaysThrough,
  selectMondayOfWeek,
  selectParisDay,
} from '@domain/paris-calendar.core';
import type { StandingsDay } from '../../lib/queries/standings.queries';

export type HeatStep = 'none' | 'faint' | 'light' | 'medium' | 'strong' | 'darkest';

const STEPS_BELOW_THE_BUSIEST = [
  { heatStep: 'none', highestShare: 0 },
  { heatStep: 'faint', highestShare: 0.2 },
  { heatStep: 'light', highestShare: 0.4 },
  { heatStep: 'medium', highestShare: 0.6 },
  { heatStep: 'strong', highestShare: 0.8 },
] as const satisfies readonly { readonly heatStep: HeatStep; readonly highestShare: number }[];

const FIRST_DAY = selectParisDay(COMPETITION_STARTS_AT);
const LAST_DAY = selectParisDay(new Date(COMPETITION_ENDS_AT.getTime() - 1));
const DAYS_OF_MONTH = listDaysThrough(FIRST_DAY, LAST_DAY);

export const DAYS_BEFORE_THE_FIRST = listDaysThrough(
  selectMondayOfWeek(FIRST_DAY),
  FIRST_DAY,
).slice(1);

const DAYS_PER_WEEK = 7;
const FIRST_MONDAY_INDEX = DAYS_PER_WEEK - DAYS_BEFORE_THE_FIRST.length;

export const DAYS_OF_A_WEEK = DAYS_OF_MONTH.slice(
  FIRST_MONDAY_INDEX,
  FIRST_MONDAY_INDEX + DAYS_PER_WEEK,
);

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
  const share = points / Math.max(busiestPoints, 1);
  return (
    STEPS_BELOW_THE_BUSIEST.find(({ highestShare }) => share <= highestShare)?.heatStep ?? 'darkest'
  );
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

const FIGURE_SIZE_BY_DIGITS = [
  { longest: 3, size: 'large' },
  { longest: 4, size: 'medium' },
] as const;

export type DayFigureSize = (typeof FIGURE_SIZE_BY_DIGITS)[number]['size'] | 'small';

export function selectDayFigureSize(points: number): DayFigureSize {
  const { length } = String(points);
  return FIGURE_SIZE_BY_DIGITS.find(({ longest }) => length <= longest)?.size ?? 'small';
}

export function selectShownDay(
  days: readonly StandingsDay[],
  tappedDayKey: CalendarDay | null,
): StandingsDay | null {
  return days.find((day) => day.dayKey === tappedDayKey) ?? days.at(-1) ?? null;
}
