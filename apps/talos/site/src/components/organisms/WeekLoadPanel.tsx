import { type JSX, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { QueryState } from '../molecules/QueryState';
import { WeekDayColumn } from '../molecules/WeekDayColumn';
import {
  DISPLAY_LOCALE,
  formatDayLetter,
  formatDayNumber,
  formatLongDay,
  toIsoDay,
} from '../../lib/calendar-day.utils';
import { useWeekLoad } from '../../lib/queries/week-load.queries';
import { selectWeatherFillClass } from './weather-words.core';
import {
  describeColumnHours,
  describeMeetingHours,
  selectBarFillRatio,
  selectLoadLabelKey,
  selectVerdictLabelKey,
} from './week-load.core';
import { WeekDaySheet } from './WeekDaySheet';

// @FollowsBlueprint organism-query-owning
export function WeekLoadPanel(): JSX.Element {
  const { t } = useTranslation();
  const weekLoad = useWeekLoad();
  const [openDate, setOpenDate] = useState<string | null>(null);
  const today = toIsoDay(new Date());
  if (weekLoad.data === undefined) {
    return <QueryState isPending={weekLoad.isPending} onRetry={() => void weekLoad.refetch()} />;
  }
  const { week } = weekLoad.data;
  if (week === null) {
    return <p className="m-0 py-3 text-body-sm text-ink-muted">{t('today.week.none')}</p>;
  }
  const openDay = week.days.find((day) => day.date === openDate);
  return (
    <section aria-label={t('today.week.label')} className="flex flex-col gap-3">
      <div className="flex items-center gap-3">
        {week.score === null ? null : (
          <span className="font-mono text-display font-bold tabular-nums text-ink">
            {week.score}
            <span className="text-heading text-ink-muted">{t('today.week.score-scale')}</span>
          </span>
        )}
        <div className="min-w-0">
          {week.verdict === null ? null : (
            <p className="m-0 text-body-sm font-bold text-ink">
              {t(selectVerdictLabelKey(week.verdict))}
            </p>
          )}
          {week.advice === null ? null : (
            <p className="m-0 text-caption text-ink-muted">{week.advice}</p>
          )}
          {week.deadlineCount === null ? null : (
            <p className="m-0 text-caption text-ink-muted">
              {t('today.week.deadlines', { count: week.deadlineCount })}
            </p>
          )}
        </div>
      </div>
      <div className="grid grid-cols-7 gap-1">
        {week.days.map((day) => {
          const columnHours = describeColumnHours(day.meetingHours, DISPLAY_LOCALE);
          const hours = describeMeetingHours(day.meetingHours, DISPLAY_LOCALE);
          return (
            <WeekDayColumn
              key={day.date}
              letter={formatDayLetter(day.date, DISPLAY_LOCALE)}
              dayNumber={formatDayNumber(day.date)}
              fillRatio={selectBarFillRatio(day.meetingHours)}
              fillClassName={selectWeatherFillClass(day.load)}
              hoursLabel={t(columnHours.key, { hours: columnHours.hours })}
              sportLabel={day.sport === null ? null : t('today.week.column.sport')}
              isToday={day.date === today}
              accessibleName={t('today.week.column.name', {
                day: formatLongDay(day.date, DISPLAY_LOCALE),
                hours: t(hours.key, { hours: hours.hours }),
                load: t(selectLoadLabelKey(day.load)),
              })}
              onOpen={() => setOpenDate(day.date)}
            />
          );
        })}
      </div>
      {openDay === undefined ? null : (
        <WeekDaySheet day={openDay} onClose={() => setOpenDate(null)} />
      )}
    </section>
  );
}
