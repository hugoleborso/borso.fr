import { ApiError } from '../../lib/api.client';
import { describe, expect, it } from 'vitest';
import { CALENDAR_FEEDS_PER_MEMBER_MAX } from '@domain/input-limits.core';
import {
  isAddressFieldKeptOpen,
  SAID_WHEN_FEED_REFUSED,
  selectCalendarFeedFormMode,
  selectCalendarFeedRefusalKey,
} from './calendar-feed-form.utils';

describe('selectCalendarFeedFormMode', () => {
  it('asks for an address when the member has no calendar, whatever was clicked before', () => {
    expect(selectCalendarFeedFormMode(0, false)).toBe('entering');
    expect(selectCalendarFeedFormMode(0, true)).toBe('entering');
  });

  it('lists the calendars, or opens the field once Add is clicked', () => {
    expect(selectCalendarFeedFormMode(1, false)).toBe('listing');
    expect(selectCalendarFeedFormMode(CALENDAR_FEEDS_PER_MEMBER_MAX - 1, true)).toBe('adding');
  });

  it('offers no field once the member holds the most calendars the API accepts', () => {
    expect(selectCalendarFeedFormMode(CALENDAR_FEEDS_PER_MEMBER_MAX, true)).toBe('full');
  });
});

describe('selectCalendarFeedRefusalKey', () => {
  it.each([
    ['too many calendars', new ApiError(409, 'feed 409', null), 'account.calendarFeedsFull'],
    ['an unreadable address', new ApiError(400, 'feed 400', null), 'account.calendarFeedInvalid'],
  ])('says %s in the card', (_case, error, key) => {
    expect(selectCalendarFeedRefusalKey(error)).toBe(key);
    expect(SAID_WHEN_FEED_REFUSED.isSaidByScreen(error)).toBe(true);
  });

  it.each([null, new Error('offline'), new ApiError(500, 'feed 500', null)])(
    'leaves %s to the notice',
    (error) => {
      expect(selectCalendarFeedRefusalKey(error)).toBeNull();
      expect(SAID_WHEN_FEED_REFUSED.isSaidByScreen(error)).toBe(false);
    },
  );
});

describe('isAddressFieldKeptOpen', () => {
  it('keeps the field open on a refused address, and closes it once one is saved', () => {
    expect(isAddressFieldKeptOpen('refused')).toBe(true);
    expect(isAddressFieldKeptOpen('saved')).toBe(false);
  });
});
