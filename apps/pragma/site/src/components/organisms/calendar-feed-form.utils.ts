/** @Feature auth */

import { CALENDAR_FEEDS_PER_MEMBER_MAX } from '@domain/input-limits.core';
import { ApiError } from '../../lib/api.client';

export const CALENDAR_SECTION_ID = 'calendar';

export const CALENDAR_SECTION_PATH = `/account?view=${CALENDAR_SECTION_ID}`;

export type CalendarFeedFormMode = 'entering' | 'adding' | 'listing' | 'full';

// @FollowsBlueprint utils-pure-module
export function selectCalendarFeedFormMode(
  feedCount: number,
  isAdding: boolean,
): CalendarFeedFormMode {
  if (feedCount === 0) return 'entering';
  if (feedCount >= CALENDAR_FEEDS_PER_MEMBER_MAX) return 'full';
  return isAdding ? 'adding' : 'listing';
}

export type CalendarFeedRefusalKey = 'account.calendarFeedInvalid' | 'account.calendarFeedsFull';

const REFUSAL_KEY_BY_STATUS = new Map<number, CalendarFeedRefusalKey>([
  [400, 'account.calendarFeedInvalid'],
  [409, 'account.calendarFeedsFull'],
]);

export function selectCalendarFeedRefusalKey(error: unknown): CalendarFeedRefusalKey | null {
  return error instanceof ApiError ? (REFUSAL_KEY_BY_STATUS.get(error.status) ?? null) : null;
}

export const SAID_WHEN_FEED_REFUSED = {
  isSaidByScreen: (error: unknown): boolean => selectCalendarFeedRefusalKey(error) !== null,
} as const;

export type CalendarFeedSaveOutcome = 'saved' | 'refused';

export function isAddressFieldKeptOpen(outcome: CalendarFeedSaveOutcome): boolean {
  return outcome === 'refused';
}
