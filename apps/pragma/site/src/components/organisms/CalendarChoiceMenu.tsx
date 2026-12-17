/** @Feature concert-registrations */

import { type JSX, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { API_BASE } from '../../lib/api.client';
import type { UpcomingConcert } from '../../lib/queries/concert-registrations.queries';
import {
  NATIVE_CALENDAR_ICON,
  NATIVE_CALENDAR_LABEL_KEY,
  selectNativeCalendar,
} from '../../routes/concerts/calendar-choice.core';
import {
  buildConcertCalendarUrl,
  buildGoogleCalendarUrl,
} from '../../routes/concerts/concert-ticket.core';
import { Menu, type MenuTriggerLook } from '../molecules/Menu';

export interface CalendarChoiceMenuProps {
  readonly concert: UpcomingConcert;
}

const TRIGGER_CLASS =
  'inline-flex min-h-14 shrink-0 cursor-pointer items-center justify-center gap-2 rounded-pill ' +
  'border border-rule-strong bg-paper text-body font-semibold text-ink hover:bg-hover ' +
  'focus-visible:outline-3 focus-visible:outline-focus max-lg:w-14 max-lg:px-0 lg:px-6';
const TRIGGER_TEXT_CLASS = 'max-lg:sr-only';

// @FollowsBlueprint organism-presentational
export function CalendarChoiceMenu({ concert }: CalendarChoiceMenuProps): JSX.Element {
  const { t } = useTranslation();
  const [nativeCalendar] = useState(() =>
    selectNativeCalendar(navigator.userAgent, navigator.maxTouchPoints),
  );
  const trigger: MenuTriggerLook = {
    icon: 'calendar',
    text: t('concerts.calendarShort'),
    className: TRIGGER_CLASS,
    textClassName: TRIGGER_TEXT_CLASS,
  };
  return (
    <Menu
      label={t('concerts.addToCalendar')}
      trigger={trigger}
      placement="top end"
      items={[
        {
          label: t('concerts.googleCalendar'),
          icon: 'google',
          tone: 'default',
          href: buildGoogleCalendarUrl(concert),
          opensInNewTab: true,
        },
        {
          label: t(NATIVE_CALENDAR_LABEL_KEY[nativeCalendar]),
          icon: NATIVE_CALENDAR_ICON[nativeCalendar],
          tone: 'default',
          href: buildConcertCalendarUrl(API_BASE, concert.sessionId),
          opensInNewTab: false,
        },
      ]}
    />
  );
}
