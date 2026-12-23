/** @Feature standings */

import { clsx } from 'clsx';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { formatMonthDay, formatWeekday } from '../../lib/day-label.utils';
import type { StandingsDay } from '../../lib/queries/standings.queries';
import { Panel } from '../atoms/Panel';
import {
  layOutCalendarCells,
  type CalendarCell,
  DAYS_BEFORE_THE_FIRST,
  type HeatStep,
  selectShownDay,
} from './day-calendar.core';

const WEEKDAYS = [
  { key: 'monday', initial: 'L' },
  { key: 'tuesday', initial: 'M' },
  { key: 'wednesday', initial: 'M' },
  { key: 'thursday', initial: 'J' },
  { key: 'friday', initial: 'V' },
  { key: 'saturday', initial: 'S' },
  { key: 'sunday', initial: 'D' },
] as const;

const CLASS_BY_HEAT: Readonly<Record<HeatStep, string>> = {
  none: 'bg-paper text-ink inset-ring-2 inset-ring-line',
  faint: 'bg-heat-1 text-ink',
  light: 'bg-heat-2 text-ink',
  medium: 'bg-heat-3 text-ink',
  strong: 'bg-heat-4 text-paper',
  darkest: 'bg-heat-5 text-paper',
};

const CELL_CLASS =
  'flex h-[clamp(2.75rem,6.9svh,3.5rem)] flex-col justify-between text-left px-1.5 py-1.25 text-xs leading-none font-semibold lg:h-[clamp(3.5rem,10.6svh,6rem)] lg:px-2.5 lg:py-2 lg:text-sm lg:leading-none';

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
        <span className="self-end font-display text-xl leading-none font-normal lg:text-3xl lg:leading-none">
          {cell.points}
        </span>
      </button>
    );
  };

  return (
    <Panel>
      <div className="-mx-1 grid grid-cols-7 gap-1 lg:mx-0 lg:gap-1.5">
        {WEEKDAYS.map(({ key, initial }) => (
          <span
            key={key}
            aria-hidden="true"
            className="text-center text-[0.8125rem] leading-tight font-bold"
          >
            {initial}
          </span>
        ))}
        {DAYS_BEFORE_THE_FIRST.map((day) => (
          <span key={day} />
        ))}
        {layOutCalendarCells(days).map(renderCell)}
      </div>
      {shownDay === null ? null : (
        <div aria-live="polite" className="flex items-center gap-5 lg:mt-auto lg:gap-7">
          <div className="shrink-0">
            <p className="text-[0.9375rem] leading-tight font-bold">
              {formatWeekday(shownDay.dayKey)}
            </p>
            <p className="font-display text-[3.125rem] leading-[1.15] text-brick lg:text-[3.5rem] lg:leading-[1.15]">
              {shownDay.points}
            </p>
          </div>
          <ol
            key={shownDay.dayKey}
            className="relative flex max-h-24 min-w-0 flex-1 flex-col gap-1.5 overflow-y-auto"
          >
            {shownDay.successes.map((success, position) => (
              <li
                key={`${success.memberId}-${success.taskTitle}-${position}`}
                className="flex shrink-0 items-baseline gap-2 text-[0.9375rem] leading-tight lg:text-base lg:leading-tight"
              >
                <span className="min-w-0 truncate font-bold lg:shrink-0">{success.pseudo}</span>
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
      )}
    </Panel>
  );
}
