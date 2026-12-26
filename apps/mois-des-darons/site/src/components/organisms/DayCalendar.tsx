/** @Feature standings */

import { clsx } from 'clsx';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { formatMonthDay, formatWeekday, formatWeekdayInitial } from '../../lib/day-label.utils';
import type { HeatStep } from '../../lib/heat-step.core';
import type { StandingsDay } from '../../lib/queries/standings.queries';
import { Panel } from '../atoms/Panel';
import {
  layOutCalendarCells,
  type CalendarCell,
  type DayFigureSize,
  DAYS_BEFORE_THE_FIRST,
  DAYS_OF_A_WEEK,
  selectDayFigureSize,
  selectShownDay,
} from './day-calendar.core';
import { FittedName } from '../atoms/FittedName';

const CLASS_BY_HEAT: Readonly<Record<HeatStep, string>> = {
  none: 'bg-paper text-ink inset-ring-2 inset-ring-line',
  faint: 'bg-heat-1 text-ink',
  light: 'bg-heat-2 text-ink',
  medium: 'bg-heat-3 text-ink',
  strong: 'bg-heat-4 text-paper',
  darkest: 'bg-heat-5 text-paper',
};

const CLASS_BY_FIGURE_SIZE: Readonly<Record<DayFigureSize, string>> = {
  large: 'text-xl',
  medium: 'text-base',
  small: 'text-[0.8125rem]',
};

const CELL_CLASS =
  'flex h-(--day-height) flex-col justify-between text-left px-1.5 py-1.25 text-xs leading-none font-semibold lg:px-2.5 lg:py-2 lg:text-sm lg:leading-none';

interface DayCalendarProps {
  readonly days: readonly StandingsDay[];
}

// @FollowsBlueprint organism-presentational
export function DayCalendar({ days }: DayCalendarProps) {
  const { t } = useTranslation();
  const [tappedDayKey, setTappedDayKey] = useState<string | null>(null);
  const shownDay = selectShownDay(days, tappedDayKey);

  const renderCell = (cell: CalendarCell) => {
    const day = formatMonthDay(cell.dayKey);
    if (cell.kind === 'to-come') {
      return (
        <span
          key={cell.dayKey}
          role="img"
          aria-label={t('standings.day-to-come', { day })}
          className={clsx(CELL_CLASS, 'bg-sunk text-ink-mute')}
        >
          {cell.dayNumber}
        </span>
      );
    }
    const isShown = cell.dayKey === shownDay?.dayKey;
    return (
      <button
        key={cell.dayKey}
        type="button"
        aria-pressed={isShown}
        aria-label={t('standings.day-cell', { day, count: cell.points })}
        onClick={() => {
          setTappedDayKey(cell.dayKey);
        }}
        className={clsx(
          CELL_CLASS,
          CLASS_BY_HEAT[cell.heatStep],
          isShown ? 'outline-3 outline-offset-1 outline-ink' : null,
        )}
      >
        <span className="self-start">{cell.dayNumber}</span>
        <span
          className={clsx(
            'self-end font-display leading-none font-normal lg:text-3xl lg:leading-none',
            CLASS_BY_FIGURE_SIZE[selectDayFigureSize(cell.points)],
          )}
        >
          {cell.points}
        </span>
      </button>
    );
  };

  return (
    <Panel>
      <div className="-mx-1 grid grid-cols-7 gap-1 lg:mx-0 lg:gap-1.5">
        {DAYS_OF_A_WEEK.map((day) => (
          <span
            key={day}
            aria-hidden="true"
            className="text-center text-[0.8125rem] leading-tight font-bold"
          >
            {formatWeekdayInitial(day)}
          </span>
        ))}
        {DAYS_BEFORE_THE_FIRST.map((day) => (
          <span key={day} />
        ))}
        {layOutCalendarCells(days).map(renderCell)}
      </div>
      {shownDay === null ? null : (
        <div
          aria-live="polite"
          className="flex min-h-(--shown-day-height) flex-auto gap-5 lg:min-h-24 lg:gap-7"
        >
          <div className="shrink-0">
            <p className="text-[0.9375rem] leading-tight font-bold">
              {formatWeekday(shownDay.dayKey)}
            </p>
            <p className="font-display text-[length:calc(3.125rem-var(--shell-shortage)*0.2)] leading-[1.15] text-brick lg:text-[3.5rem] lg:leading-[1.15]">
              {shownDay.points}
            </p>
          </div>
          <div className="relative min-w-0 flex-1">
            <ol
              key={shownDay.dayKey}
              // eslint-disable-next-line borso/no-vertical-scroll-container -- the one list of the calendar, the successes of the shown day
              className="scroll-shadows absolute inset-x-0 top-0 flex h-[round(down,100%,1.6rem)] flex-col overflow-y-auto"
            >
              {shownDay.successes.map((success, position) => (
                <li
                  key={`${success.memberId}-${success.taskTitle}-${position}`}
                  className="flex h-[1.6rem] shrink-0 items-baseline gap-2 text-[0.9375rem] leading-tight lg:text-base lg:leading-tight"
                >
                  <FittedName className="font-bold lg:shrink-0">{success.pseudo}</FittedName>
                  <span className="sr-only min-w-0 flex-1 truncate font-medium text-ink-mute lg:not-sr-only lg:truncate">
                    {success.taskTitle}
                  </span>
                  <span className="ml-auto pr-1 font-display text-[1.1875rem] leading-[1.1]">
                    {success.points}
                  </span>
                </li>
              ))}
            </ol>
          </div>
        </div>
      )}
    </Panel>
  );
}
