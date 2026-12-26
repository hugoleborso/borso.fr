import { describe, expect, it } from 'vitest';
import { selectOfflineTitle } from './offline-banner.core';

const LATE_EVENING = Date.parse('2026-12-25T22:59:00.000Z');
const PAST_MIDNIGHT = Date.parse('2026-12-25T23:01:00.000Z');

// @FollowsBlueprint test-pure-unit
describe('selectOfflineTitle', () => {
  it('says only that the phone is offline when the last sync is from the same day in Paris', () => {
    const title = { key: 'common.offlineTitle', shortDate: null };
    const now = LATE_EVENING;
    expect(selectOfflineTitle({ lastSyncAt: now, now, locale: 'fr' })).toEqual(title);
    expect(selectOfflineTitle({ lastSyncAt: null, now, locale: 'fr' })).toEqual(title);
  });

  it.each([
    ['fr', '25 décembre', '25 déc.'],
    ['en', 'December 25', 'Dec 25'],
  ])(
    'adds the day of the last sync once midnight has passed in Paris, in %s',
    (locale, date, shortDate) => {
      expect(selectOfflineTitle({ lastSyncAt: LATE_EVENING, now: PAST_MIDNIGHT, locale })).toEqual({
        key: 'common.offlineSince',
        date,
        shortDate,
      });
    },
  );
});
