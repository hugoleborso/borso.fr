import type { JSX } from 'react';
import { useTranslation } from 'react-i18next';
import { WeekDayStation } from '../molecules/WeekDayStation';
import { DISPLAY_LOCALE, formatLongDay, formatWeekdayAndDay } from '../../lib/calendar-day.utils';
import type { ListedWeekDay } from '../../lib/queries/week-load.queries';
import { selectMeanderLane, selectMeanderStretch } from './today-agenda.core';
import {
  deriveTrackShares,
  describeDuration,
  joinPresentParts,
  selectDayTone,
  selectEveningTag,
  selectLoadLabelKey,
  selectLoadRingClass,
} from './week-load.core';

export interface WeekDayRowProps {
  readonly day: ListedWeekDay;
  readonly position: number;
  readonly dayCount: number;
  readonly today: string;
  readonly onOpen: () => void;
}

const ACCESSIBLE_NAME_SEPARATOR = ', ';

// @FollowsBlueprint organism-presentational
export function WeekDayRow({
  day,
  position,
  dayCount,
  today,
  onOpen,
}: WeekDayRowProps): JSX.Element {
  const { t } = useTranslation();
  const meeting = describeDuration(day.meetingHours);
  const meetingText = meeting === null ? null : t(meeting.key, meeting.values);
  const toConfirm = describeDuration(day.hoursToConfirm);
  const toConfirmText = toConfirm === null ? null : t(toConfirm.key, toConfirm.values);
  const tag = selectEveningTag(day.evening, day.eveningKind);
  const eveningTag = tag === null ? null : { label: t(tag.labelKey), tone: tag.tone };
  const shares = deriveTrackShares(day.meetingHours, day.hoursToConfirm);
  return (
    <WeekDayStation
      rail={{
        lane: selectMeanderLane(position),
        tone: selectDayTone(day.date, today),
        stretch: selectMeanderStretch(position, dayCount),
      }}
      ringClassName={selectLoadRingClass(day.load)}
      isToday={day.date === today}
      dayLabel={formatWeekdayAndDay(day.date, DISPLAY_LOCALE)}
      hoursLabel={meetingText ?? t('today.week.row.free')}
      filledShare={shares.filled}
      pendingShare={shares.pending}
      eveningLabel={day.evening ?? t('today.week.row.evening-free')}
      isEveningFree={day.evening === null}
      eveningTag={eveningTag}
      toConfirmLabel={
        toConfirmText === null ? null : t('today.week.row.to-confirm', { duration: toConfirmText })
      }
      sportLabel={day.sport === null ? null : t('today.week.row.sport', { sport: day.sport })}
      accessibleName={joinPresentParts(
        [
          formatLongDay(day.date, DISPLAY_LOCALE),
          meetingText === null
            ? t('today.week.day.no-meeting')
            : t('today.week.day.meeting-hours', { duration: meetingText }),
          toConfirmText === null
            ? null
            : t('today.week.day.to-confirm', { duration: toConfirmText }),
          day.evening === null
            ? t('today.week.day.evening-free')
            : t('today.week.day.evening', { evening: day.evening }),
          eveningTag?.label ?? null,
          day.sport === null ? null : t('today.week.day.sport', { sport: day.sport }),
          t(selectLoadLabelKey(day.load)),
        ],
        ACCESSIBLE_NAME_SEPARATOR,
      )}
      onOpen={onOpen}
    />
  );
}
