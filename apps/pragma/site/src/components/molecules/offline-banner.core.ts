import { BAND_TIME_ZONE } from '@domain/band-time-zone.core';
import { bandDayOf } from '@domain/session-schedule.core';

export type OfflineTitle =
  | { readonly key: 'common.offlineTitle'; readonly shortDate: null }
  | {
      readonly key: 'common.offlineSince';
      readonly date: string;
      readonly shortDate: string;
    };

const SAME_DAY = { key: 'common.offlineTitle', shortDate: null } as const;

export interface OfflineMoment {
  readonly lastSyncAt: number | null;
  readonly now: number;
  readonly locale: string;
}

// @FollowsBlueprint core-message-selection
export function selectOfflineTitle({ lastSyncAt, now, locale }: OfflineMoment): OfflineTitle {
  if (lastSyncAt === null) return SAME_DAY;
  const lastSync = new Date(lastSyncAt);
  const isSameDay = bandDayOf(lastSync) === bandDayOf(new Date(now));
  if (isSameDay) return SAME_DAY;
  const formatWith = (month: 'long' | 'short'): string =>
    new Intl.DateTimeFormat(locale, { timeZone: BAND_TIME_ZONE, day: 'numeric', month }).format(
      lastSync,
    );
  return {
    key: 'common.offlineSince',
    date: formatWith('long'),
    shortDate: formatWith('short'),
  };
}

export interface OfflineBannerView {
  readonly waitingCount: number | null;
}

// @FollowsBlueprint core-view-projection
export function describeOfflineBanner(
  isOnline: boolean,
  waitingCount: number,
): OfflineBannerView | null {
  const hasChangesWaiting = waitingCount > 0;
  if (isOnline && !hasChangesWaiting) return null;
  return { waitingCount: hasChangesWaiting ? waitingCount : null };
}
