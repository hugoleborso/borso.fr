import type { JSX } from 'react';
import { useTranslation } from 'react-i18next';
import { BottomSheet } from '../atoms/BottomSheet';
import { Chip } from '../atoms/Chip';
import { StackedTrack } from '../atoms/StackedTrack';
import { WeatherDot } from '../atoms/WeatherDot';
import { LongText } from '../molecules/LongText';
import { DISPLAY_LOCALE, formatLongDay } from '../../lib/calendar-day.utils';
import type { ListedWeekDay } from '../../lib/queries/week-load.queries';
import { describeDuration, selectEveningTag } from './week-load.core';

export interface WeekDaySheetProps {
  readonly day: ListedWeekDay;
  readonly onClose: () => void;
}

const LINE_CLASS_NAME = 'flex items-center gap-2.5 py-2.5 border-b border-line last:border-b-0';
const NEUTRAL_DOT_CLASS_NAME = 'bg-line-strong';

// @FollowsBlueprint organism-presentational
export function WeekDaySheet({ day, onClose }: WeekDaySheetProps): JSX.Element {
  const { t } = useTranslation();
  const title = formatLongDay(day.date, DISPLAY_LOCALE);
  const meeting = describeDuration(day.meetingHours);
  const toConfirm = describeDuration(day.hoursToConfirm);
  const tag = selectEveningTag(day.evening, day.eveningKind);
  return (
    <BottomSheet title={title} closeLabel={t('common.close')} onClose={onClose}>
      <p className="m-0 text-caption text-ink-muted">{title}</p>
      <h2 className="m-0 mt-1 mb-2 text-(length:--text-focus) leading-(--text-focus--line-height) font-bold text-ink">
        {meeting === null
          ? t('today.week.day.no-meeting')
          : t('today.week.day.meeting-hours', { duration: t(meeting.key, meeting.values) })}
      </h2>
      <ul className="m-0 p-0 list-none text-body-sm text-ink">
        {toConfirm === null ? null : (
          <li className={LINE_CLASS_NAME}>
            <span className="w-2.5 shrink-0">
              <StackedTrack filledShare={0} pendingShare={1} />
            </span>
            {t('today.week.day.to-confirm', { duration: t(toConfirm.key, toConfirm.values) })}
          </li>
        )}
        <li className={LINE_CLASS_NAME}>
          <WeatherDot fillClassName={NEUTRAL_DOT_CLASS_NAME} />
          <div className="flex flex-col min-w-0 max-h-18">
            <LongText
              title={title}
              titleLine={
                <span className="block wrap-anywhere">
                  {day.evening === null
                    ? t('today.week.day.evening-free')
                    : t('today.week.day.evening', { evening: day.evening })}
                </span>
              }
            />
          </div>
          {tag === null ? null : (
            <Chip tone={tag.tone} className="h-5">
              {t(tag.labelKey)}
            </Chip>
          )}
        </li>
        <li className={LINE_CLASS_NAME}>
          <WeatherDot fillClassName={day.sport === null ? NEUTRAL_DOT_CLASS_NAME : 'bg-success'} />
          <div className="flex flex-col min-w-0 max-h-18">
            <LongText
              title={title}
              titleLine={
                <span className="block wrap-anywhere">
                  {day.sport === null
                    ? t('today.week.day.sport-rest')
                    : t('today.week.day.sport', { sport: day.sport })}
                </span>
              }
            />
          </div>
        </li>
      </ul>
    </BottomSheet>
  );
}
