import type { Weather } from '@domain/weather.core';
import type { JSX } from 'react';
import { useTranslation } from 'react-i18next';
import { BottomSheet } from '../atoms/BottomSheet';
import { WeatherDot } from '../atoms/WeatherDot';
import { DISPLAY_LOCALE, formatLongDay } from '../../lib/calendar-day.utils';
import { selectWeatherFillClass } from './weather-words.core';
import { describeMeetingHours } from './week-load.core';

export interface SheetWeekDay {
  readonly date: string;
  readonly meetingHours: number;
  readonly evening: string | null;
  readonly load: Weather | null;
  readonly sport: string | null;
}

export interface WeekDaySheetProps {
  readonly day: SheetWeekDay;
  readonly onClose: () => void;
}

const LINE_CLASS_NAME = 'flex items-center gap-2.5 py-2.5 border-b border-line last:border-b-0';

// @FollowsBlueprint organism-presentational
export function WeekDaySheet({ day, onClose }: WeekDaySheetProps): JSX.Element {
  const { t } = useTranslation();
  const title = formatLongDay(day.date, DISPLAY_LOCALE);
  const hours = describeMeetingHours(day.meetingHours, DISPLAY_LOCALE);
  return (
    <BottomSheet title={title} closeLabel={t('common.close')} onClose={onClose}>
      <p className="m-0 text-caption text-ink-muted">{title}</p>
      <h2 className="m-0 mt-1 mb-2 text-(length:--text-focus) leading-(--text-focus--line-height) font-bold text-ink">
        {t(hours.key, { hours: hours.hours })}
      </h2>
      <ul className="m-0 p-0 list-none text-body-sm text-ink">
        <li className={LINE_CLASS_NAME}>
          <WeatherDot fillClassName={selectWeatherFillClass(day.load)} />
          {day.evening === null
            ? t('week.day.evening-free')
            : t('week.day.evening', { evening: day.evening })}
        </li>
        <li className={LINE_CLASS_NAME}>
          <WeatherDot fillClassName={day.sport === null ? 'bg-line-strong' : 'bg-success'} />
          {day.sport === null
            ? t('week.day.sport-rest')
            : t('week.day.sport', { sport: day.sport })}
        </li>
      </ul>
    </BottomSheet>
  );
}
