import { type JSX, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Card } from '../atoms/Card';
import { QueryState } from '../molecules/QueryState';
import { toIsoDay } from '../../lib/calendar-day.utils';
import { useWeekLoad } from '../../lib/queries/week-load.queries';
import { joinPresentParts, selectVerdictLabelKey } from './week-load.core';
import { WeekDayRow } from './WeekDayRow';
import { WeekDaySheet } from './WeekDaySheet';

const NOTE_SEPARATOR = ' · ';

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
  const note = joinPresentParts(
    [
      week.advice,
      week.deadlineCount === null ? null : t('today.week.deadlines', { count: week.deadlineCount }),
    ],
    NOTE_SEPARATOR,
  );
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
          {note === '' ? null : <p className="m-0 text-caption text-ink-muted">{note}</p>}
        </div>
      </div>
      <Card padding="none" className="overflow-hidden">
        <ul className="m-0 p-0 list-none *:px-1">
          {week.days.map((day, position) => (
            <WeekDayRow
              key={day.date}
              day={day}
              position={position}
              dayCount={week.days.length}
              today={today}
              onOpen={() => setOpenDate(day.date)}
            />
          ))}
        </ul>
      </Card>
      {openDay === undefined ? null : (
        <WeekDaySheet day={openDay} onClose={() => setOpenDate(null)} />
      )}
    </section>
  );
}
