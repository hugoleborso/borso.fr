import { BAND_TIME_ZONE } from '@domain/band-time-zone.core';
import { bandDayOf } from '@domain/session-schedule.core';

export type OfflineTitle =
  | { readonly key: 'common.offlineTitle' }
  | { readonly key: 'common.offlineSince'; readonly date: string };

export interface OfflineMoment {
  readonly lastSyncAt: number | null;
  readonly now: number;
  readonly locale: string;
}

// @FollowsBlueprint core-message-selection
export function selectOfflineTitle({ lastSyncAt, now, locale }: OfflineMoment): OfflineTitle {
  if (lastSyncAt === null) return { key: 'common.offlineTitle' };
  const lastSync = new Date(lastSyncAt);
  const isSameDay = bandDayOf(lastSync) === bandDayOf(new Date(now));
  if (isSameDay) return { key: 'common.offlineTitle' };
  const formatter = new Intl.DateTimeFormat(locale, {
    timeZone: BAND_TIME_ZONE,
    day: 'numeric',
    month: 'long',
  });
  return { key: 'common.offlineSince', date: formatter.format(lastSync) };
}
